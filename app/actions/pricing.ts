"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/app/lib/admin";
import { writableBid, type WritableBid } from "@/app/lib/bid-access";
import { dollarsToCents } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";

type ActionState = { tone: "status" | "error"; message: string };

type LineRecord = {
  id: string;
  description: string;
  quantity: number | string;
  unit_label: string;
  rate_card_item_id: string | null;
  unit_cost_cents: number | null;
  unit_sell_cents: number | null;
  line_cost_cents: number | null;
  line_sell_cents: number | null;
};

type RateHit = { id: string; unit_cost_cents: number; unit_sell_cents: number; method: "fts" | "trgm" | "manual" | null };

export type RepriceLine = {
  id: string;
  description: string;
  state: "ready" | "unchanged" | "unmatched" | "skipped";
  currentCost: number | null;
  currentSell: number | null;
  nextCost: number | null;
  nextSell: number | null;
  unitCost: number | null;
  unitSell: number | null;
  itemId: string | null;
};

export type MoneyPreview = {
  cost: number | null;
  sell: number | null;
  profit: number | null;
  margin: number | null;
};

export type RepricePreview = {
  tone: "status" | "error";
  message: string;
  lines: RepriceLine[];
  before: MoneyPreview;
  after: MoneyPreview;
};

function lineAmount(quantity: number | string, unitCents: number): number {
  return Math.round(Number(quantity) * unitCents);
}

function previewMoney(cost: number | null, sell: number | null): MoneyPreview {
  if (cost === null || sell === null) return { cost: null, sell: null, profit: null, margin: null };
  const profit = sell - cost;
  return { cost, sell, profit, margin: sell > 0 ? (profit / sell) * 100 : null };
}

function sumKnown(lines: Array<{ cost: number | null; sell: number | null }>): MoneyPreview {
  if (lines.some((line) => line.cost === null || line.sell === null)) return previewMoney(null, null);
  const cost = lines.reduce((sum, line) => sum + (line.cost ?? 0), 0);
  const sell = lines.reduce((sum, line) => sum + (line.sell ?? 0), 0);
  return previewMoney(cost, sell);
}

async function loadLines(bidId: string): Promise<LineRecord[] | null> {
  const result = await adminClient()
    .from("bid_lines")
    .select("id,description,quantity,unit_label,rate_card_item_id,unit_cost_cents,unit_sell_cents,line_cost_cents,line_sell_cents")
    .eq("bid_id", bidId)
    .order("sort_order", { ascending: true });
  if (result.error) return null;
  return (result.data ?? []) as LineRecord[];
}

async function currentRate(cardId: string, line: LineRecord): Promise<RateHit | null> {
  const admin = adminClient();
  if (line.rate_card_item_id) {
    const item = await admin
      .from("rate_card_items")
      .select("id,unit_cost_cents,unit_sell_cents")
      .eq("id", line.rate_card_item_id)
      .eq("rate_card_id", cardId)
      .maybeSingle();
    if (item.data) return { ...(item.data as Omit<RateHit, "method">), method: null };
  }
  const matched = await admin.rpc("match_scope_line", { card_id: cardId, phrase: line.description, unit: line.unit_label });
  const hit = (matched.data?.[0] ?? null) as { rate_card_item_id?: string; method?: "fts" | "trgm" } | null;
  if (!hit?.rate_card_item_id) return null;
  const item = await admin
    .from("rate_card_items")
    .select("id,unit_cost_cents,unit_sell_cents")
    .eq("id", hit.rate_card_item_id)
    .maybeSingle();
  if (!item.data) return null;
  return { ...(item.data as Omit<RateHit, "method">), method: hit.method ?? null };
}

function selectedIds(formData: FormData): string[] {
  return formData
    .getAll("lineId")
    .map((value) => String(value))
    .filter(Boolean);
}

export async function previewReprice(
  _previous: RepricePreview | null,
  formData: FormData,
): Promise<RepricePreview> {
  const bid = await writableBid(String(formData.get("bidId") ?? ""));
  if (!bid) {
    return emptyPreview("error", "This quote cannot be repriced from this screen.");
  }
  const lines = await loadLines(bid.id);
  if (!lines) return emptyPreview("error", "The scope lines did not load.");
  const chosen = new Set(selectedIds(formData));
  if (chosen.size === 0) return emptyPreview("error", "Choose at least one line to preview.");

  const planned = await plan(bid, lines, chosen);
  const ready = planned.filter((line) => line.state === "ready");
  return {
    tone: ready.length === 0 ? "error" : "status",
    message:
      ready.length === 0
        ? "None of the selected lines have a current rate that differs from the quoted price."
        : `${ready.length} ${ready.length === 1 ? "line uses" : "lines use"} the current rate. Nothing is saved until you confirm.`,
    lines: planned,
    before: sumKnown(lines.map((line) => ({ cost: line.line_cost_cents, sell: line.line_sell_cents }))),
    after: sumKnown(
      lines.map((line) => {
        const next = planned.find((row) => row.id === line.id);
        if (next?.state === "ready") return { cost: next.nextCost, sell: next.nextSell };
        return { cost: line.line_cost_cents, sell: line.line_sell_cents };
      }),
    ),
  };
}

export async function confirmReprice(
  _previous: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const bid = await writableBid(String(formData.get("bidId") ?? ""));
  if (!bid) return { tone: "error", message: "This quote cannot be repriced from this screen." };
  const lines = await loadLines(bid.id);
  if (!lines) return { tone: "error", message: "The scope lines did not load." };
  const chosen = new Set(selectedIds(formData));
  const planned = await plan(bid, lines, chosen);
  const ready = planned.filter((line) => line.state === "ready");
  if (ready.length === 0) {
    return { tone: "error", message: "No selected line was repriced. Quoted prices are unchanged." };
  }

  for (const line of ready) {
    if (line.nextCost === null || line.nextSell === null) continue;
    if (line.unitCost === null || line.unitSell === null) continue;
    const saved = await writeLine(bid, line.id, {
      unitCost: line.unitCost,
      unitSell: line.unitSell,
      lineCost: line.nextCost,
      lineSell: line.nextSell,
      method: null,
      itemId: line.itemId,
    });
    if (!saved) return { tone: "error", message: "The reprice stopped. Reload and check the quote." };
  }

  await refreshTotals(bid, lines.map((line) => line.id));
  revalidateBid(bid);
  return { tone: "status", message: `Repriced ${ready.length} ${ready.length === 1 ? "line" : "lines"} from the current rate card.` };
}

export async function setManualPrice(
  _previous: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const bid = await writableBid(String(formData.get("bidId") ?? ""));
  if (!bid) return { tone: "error", message: "This line cannot be priced from this screen." };
  const lineId = String(formData.get("lineId") ?? "");
  const cost = dollarsToCents(String(formData.get("cost") ?? ""));
  const sell = dollarsToCents(String(formData.get("sell") ?? ""));
  if (!lineId || cost === null || sell === null) {
    return { tone: "error", message: "Enter a cost and a sell price. Nothing was guessed." };
  }
  const lines = await loadLines(bid.id);
  const line = lines?.find((row) => row.id === lineId);
  if (!line) return { tone: "error", message: "That line is not on this quote." };
  const quantity = Number(line.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return { tone: "error", message: "That line has no quantity to price." };
  }
  const saved = await writeLine(bid, lineId, {
    unitCost: cost,
    unitSell: sell,
    lineCost: lineAmount(quantity, cost),
    lineSell: lineAmount(quantity, sell),
    method: "manual",
    itemId: line.rate_card_item_id,
  });
  if (!saved) return { tone: "error", message: "The manual price was not saved." };
  await refreshTotals(bid, lines?.map((row) => row.id) ?? []);
  revalidateBid(bid);
  return { tone: "status", message: `Priced “${line.description}” by hand. No rate was invented for any other line.` };
}

export async function priceUnmatched(bid: WritableBid): Promise<ActionState> {
  const lines = await loadLines(bid.id);
  if (!lines) return { tone: "error", message: "The scope lines did not load." };
  const open = lines.filter((line) => line.line_sell_cents === null || line.line_cost_cents === null);
  if (open.length === 0) {
    await refreshTotals(bid, lines.map((line) => line.id));
    revalidateBid(bid);
    return { tone: "status", message: "Every line already has a quoted price. Nothing was changed." };
  }

  const unmatched: string[] = [];
  for (const line of open) {
    const rate = await currentRate(bid.rate_card_id, line);
    if (!rate) {
      unmatched.push(line.description);
      continue;
    }
    const saved = await writeLine(bid, line.id, {
      unitCost: rate.unit_cost_cents,
      unitSell: rate.unit_sell_cents,
      lineCost: lineAmount(line.quantity, rate.unit_cost_cents),
      lineSell: lineAmount(line.quantity, rate.unit_sell_cents),
      method: rate.method,
      itemId: rate.id,
    });
    if (!saved) return { tone: "error", message: "Pricing stopped before every open line was saved." };
  }

  await refreshTotals(bid, lines.map((line) => line.id));
  revalidateBid(bid);
  if (unmatched.length > 0) {
    return {
      tone: "error",
      message: `Needs a rate: ${unmatched.join(", ")}. Quoted lines were left alone.`,
    };
  }
  return { tone: "status", message: "Priced the lines that were still open. Existing quotes were not rewritten." };
}

async function plan(bid: WritableBid, lines: LineRecord[], chosen: Set<string>): Promise<RepriceLine[]> {
  const rows: RepriceLine[] = [];
  for (const line of lines) {
    if (!chosen.has(line.id)) {
      rows.push(row(line, "skipped", line.line_cost_cents, line.line_sell_cents));
      continue;
    }
    if (line.line_cost_cents === null || line.line_sell_cents === null) {
      rows.push(row(line, "unmatched", null, null));
      continue;
    }
    const rate = await currentRate(bid.rate_card_id, line);
    if (!rate) {
      rows.push(row(line, "unmatched", line.line_cost_cents, line.line_sell_cents));
      continue;
    }
    const nextCost = lineAmount(line.quantity, rate.unit_cost_cents);
    const nextSell = lineAmount(line.quantity, rate.unit_sell_cents);
    const same = nextCost === line.line_cost_cents && nextSell === line.line_sell_cents;
    rows.push({
      ...row(line, same ? "unchanged" : "ready", nextCost, nextSell),
      unitCost: rate.unit_cost_cents,
      unitSell: rate.unit_sell_cents,
      itemId: rate.id,
    });
  }
  return rows;
}

function row(line: LineRecord, state: RepriceLine["state"], nextCost: number | null, nextSell: number | null): RepriceLine {
  return {
    id: line.id,
    description: line.description,
    state,
    currentCost: line.line_cost_cents,
    currentSell: line.line_sell_cents,
    nextCost,
    nextSell,
    unitCost: line.unit_cost_cents,
    unitSell: line.unit_sell_cents,
    itemId: line.rate_card_item_id,
  };
}

async function writeLine(
  bid: WritableBid,
  lineId: string,
  price: { unitCost: number; unitSell: number; lineCost: number; lineSell: number; method: "manual" | "fts" | "trgm" | null; itemId: string | null },
): Promise<boolean> {
  const patch = {
    unit_cost_cents: price.unitCost,
    unit_sell_cents: price.unitSell,
    line_cost_cents: price.lineCost,
    line_sell_cents: price.lineSell,
    match_method: price.method,
    rate_card_item_id: price.itemId,
  };
  if (bid.is_demo) {
    const result = await adminClient().from("bid_lines").update(patch).eq("id", lineId).eq("bid_id", bid.id);
    return !result.error;
  }
  const session = await readSession();
  if (!session) return false;
  const result = await session.client.from("bid_lines").update(patch).eq("id", lineId).eq("bid_id", bid.id);
  return !result.error;
}

async function refreshTotals(bid: WritableBid, lineIds: string[]): Promise<void> {
  const lines = await loadLines(bid.id);
  const relevant = lines ?? [];
  void lineIds;
  const complete = relevant.every((line) => line.line_cost_cents !== null && line.line_sell_cents !== null);
  const cost = complete ? relevant.reduce((sum, line) => sum + (line.line_cost_cents ?? 0), 0) : null;
  const sell = complete ? relevant.reduce((sum, line) => sum + (line.line_sell_cents ?? 0), 0) : null;
  const patch = { cost_total_cents: cost, sell_total_cents: sell, status: complete ? "priced" : "incoming" };
  if (bid.is_demo) {
    await adminClient().from("bids").update(patch).eq("id", bid.id);
    return;
  }
  const session = await readSession();
  if (!session) return;
  await session.client.from("bids").update(patch).eq("id", bid.id);
}

function revalidateBid(bid: WritableBid) {
  revalidatePath(bid.is_demo ? "/demo" : `/b/${bid.id}`);
  revalidatePath("/dashboard");
  if (bid.share_slug) revalidatePath(`/quote/${bid.share_slug}`);
}

function emptyPreview(tone: "status" | "error", message: string): RepricePreview {
  const blank = previewMoney(null, null);
  return { tone, message, lines: [], before: blank, after: blank };
}
