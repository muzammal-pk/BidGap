"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminClient } from "@/app/lib/admin";
import { dollarsToCents } from "@/app/lib/money";
import { shareSlug } from "@/app/lib/share-slug";
import { readSession } from "@/app/lib/session";
import type { DemoActionState } from "@/app/actions/demo";

const UNITS = new Set(["sqft", "lnft", "each"]);
const SAMPLE_RATES = [
  { task_name: "Interior wall paint", unit_label: "sqft", unit_cost_cents: 85, unit_sell_cents: 170 },
  { task_name: "Trim and baseboards", unit_label: "lnft", unit_cost_cents: 140, unit_sell_cents: 310 },
  { task_name: "Ceiling paint", unit_label: "sqft", unit_cost_cents: 95, unit_sell_cents: 205 },
  { task_name: "Interior door, one side", unit_label: "each", unit_cost_cents: 4500, unit_sell_cents: 9500 },
] as const;

type CardRow = { id: string; created_at: string };
type BidTip = {
  id: string;
  project_name: string;
  client_name: string;
  revision: number;
  rate_card_id: string;
  share_slug: string | null;
};

export async function createJob(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const session = await readSession();
  if (!session) return { tone: "error", message: "Sign in before creating a job." };

  const project = String(formData.get("project") ?? "").replace(/\s+/g, " ").trim();
  const clientName = String(formData.get("client") ?? "").replace(/\s+/g, " ").trim();
  const draft = readDraftLines(String(formData.get("lines") ?? ""));
  if (project.length < 2 || project.length > 80 || clientName.length < 2 || clientName.length > 120) {
    return { tone: "error", message: "Enter a project name and a client name." };
  }
  if ("error" in draft) return { tone: "error", message: draft.error };

  const setup = readRateSetup(String(formData.get("rateSetup") ?? ""));
  if ("error" in setup) return { tone: "error", message: setup.error };
  const card = await prepareCard(session, setup.mode);
  if ("error" in card) return { tone: "error", message: card.error };

  const sentId = crypto.randomUUID();
  const slug = await openSlug(project, 1);
  const sent = await session.client.from("bids").insert({
    id: sentId,
    owner_id: session.userId,
    rate_card_id: card.id,
    is_demo: false,
    project_name: project,
    client_name: clientName,
    revision: 1,
    status: "incoming",
    share_slug: slug,
  });
  if (sent.error) return { tone: "error", message: "The job was not created." };

  let costTotal = 0;
  let sellTotal = 0;
  let complete = true;
  for (const [index, line] of draft.lines.entries()) {
    const price = await priceDraftLine(session, card, line);
    if ("error" in price && price.error) {
      await session.client.from("bids").delete().eq("id", sentId);
      return { tone: "error", message: price.error };
    }
    if (price.unitCost === null || price.unitSell === null) complete = false;
    else {
      costTotal += price.lineCost ?? 0;
      sellTotal += price.lineSell ?? 0;
    }
    const inserted = await session.client.from("bid_lines").insert({
      id: crypto.randomUUID(),
      bid_id: sentId,
      line_key: `line-${index + 1}`,
      description: line.description,
      quantity: line.quantity,
      unit_label: line.unit,
      change_kind: "original",
      sort_order: index + 1,
      rate_card_item_id: price.itemId,
      match_method: price.method,
      unit_cost_cents: price.unitCost,
      unit_sell_cents: price.unitSell,
      line_cost_cents: price.lineCost,
      line_sell_cents: price.lineSell,
    });
    if (inserted.error) {
      await session.client.from("bids").delete().eq("id", sentId);
      return { tone: "error", message: "A scope line was not saved, so the job was not created." };
    }
  }

  if (complete) {
    await session.client
      .from("bids")
      .update({ status: "priced", sell_total_cents: sellTotal, cost_total_cents: costTotal })
      .eq("id", sentId);
  }

  revalidatePath("/dashboard");
  redirect(`/b/${sentId}`);
}

export async function createRevision(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const session = await readSession();
  if (!session) return { tone: "error", message: "Sign in before creating a revision." };
  const sourceId = String(formData.get("bidId") ?? "");
  const source = await session.client
    .from("bids")
    .select("id,project_name,client_name,revision,rate_card_id,share_slug")
    .eq("id", sourceId)
    .maybeSingle();
  const tip = source.data as BidTip | null;
  if (source.error || !tip) return { tone: "error", message: "That job is not on your account." };

  const lines = await session.client
    .from("bid_lines")
    .select("line_key,description,quantity,unit_label,sort_order,rate_card_item_id,unit_cost_cents,unit_sell_cents,line_cost_cents,line_sell_cents")
    .eq("bid_id", tip.id);
  if (lines.error) return { tone: "error", message: "The current scope could not be copied." };

  const nextRevision = tip.revision + 1;
  const nextId = crypto.randomUUID();
  const copiedLines = (lines.data ?? []) as Array<Record<string, unknown>>;
  const complete = copiedLines.length > 0 && copiedLines.every((line) => line.line_cost_cents !== null && line.line_sell_cents !== null);
  const created = await session.client.from("bids").insert({
    id: nextId,
    owner_id: session.userId,
    rate_card_id: tip.rate_card_id,
    is_demo: false,
    project_name: tip.project_name,
    client_name: tip.client_name,
    revision: nextRevision,
    previous_bid_id: tip.id,
    status: complete ? "priced" : "incoming",
    sell_total_cents: complete ? copiedLines.reduce((sum, line) => sum + Number(line.line_sell_cents), 0) : null,
    cost_total_cents: complete ? copiedLines.reduce((sum, line) => sum + Number(line.line_cost_cents), 0) : null,
    share_slug: await openSlug(tip.project_name, nextRevision),
  });
  if (created.error) return { tone: "error", message: "The new revision was not created." };

  const copies = copiedLines.map((line) => ({
    id: crypto.randomUUID(),
    bid_id: nextId,
    line_key: line.line_key,
    description: line.description,
    quantity: line.quantity,
    unit_label: line.unit_label,
    change_kind: "unchanged",
    sort_order: line.sort_order,
    rate_card_item_id: line.rate_card_item_id,
    match_method: line.unit_sell_cents === null ? null : "carry",
    unit_cost_cents: line.unit_cost_cents,
    unit_sell_cents: line.unit_sell_cents,
    line_cost_cents: line.line_cost_cents,
    line_sell_cents: line.line_sell_cents,
  }));
  if (copies.length > 0) {
    const inserted = await session.client.from("bid_lines").insert(copies);
    if (inserted.error) return { tone: "error", message: "The revision lines were not copied." };
  }

  revalidatePath("/dashboard");
  redirect(`/b/${nextId}`);
}

const BID_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function deleteOwnedJob(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const session = await readSession();
  if (!session) return { tone: "error", message: "Sign in before deleting a job." };

  const bidId = String(formData.get("bidId") ?? "").trim();
  if (!BID_ID.test(bidId)) return { tone: "error", message: "That job is not on your account." };

  const owned = await session.client
    .from("bids")
    .select("id,project_name,is_demo,owner_id")
    .eq("id", bidId)
    .maybeSingle();
  const row = owned.data as { id: string; project_name: string; is_demo: boolean; owner_id: string | null } | null;
  if (owned.error || !row || row.is_demo || row.owner_id !== session.userId) {
    return { tone: "error", message: "That job is not on your account." };
  }

  const removed = await session.client.rpc("delete_owned_job", { target_bid_id: bidId });
  if (removed.error) return { tone: "error", message: "That job was not deleted." };
  const result = (Array.isArray(removed.data) ? removed.data[0] : removed.data) as
    | { project_name?: string; deleted_count?: number }
    | null;
  if (!result?.deleted_count) return { tone: "error", message: "That job was not deleted." };

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/jobs");
  revalidatePath("/dashboard/estimates");
  revalidatePath("/dashboard/intelligence");
  revalidatePath("/b", "layout");

  if (String(formData.get("afterDelete") ?? "") === "jobs") {
    redirect("/dashboard/jobs");
  }
  return { tone: "status", message: `Deleted “${row.project_name}”. The client quote for that job is gone.` };
}

type RateMode = "saved" | "sample" | "blank" | "manual";
type DraftLine = { description: string; quantity: number; unit: string; cost: string; sell: string };
type PreparedCard = { id: string; mode: RateMode };

function readRateSetup(raw: string): { mode: RateMode } | { error: string } {
  if (raw === "saved" || raw === "sample" || raw === "blank" || raw === "manual") return { mode: raw };
  return { error: "Choose a sample card, a blank card, or prices typed on the lines." };
}

function readDraftLines(raw: string): { lines: DraftLine[] } | { error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { error: "Add at least one scope line." };
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 40) {
    return { error: "Add between 1 and 40 scope lines." };
  }
  const lines: DraftLine[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") return { error: "One scope line could not be read." };
    const row = entry as { description?: unknown; quantity?: unknown; unit?: unknown; cost?: unknown; sell?: unknown };
    const description = String(row.description ?? "").replace(/\s+/g, " ").trim();
    const quantity = Number(row.quantity);
    const unit = String(row.unit ?? "");
    if (description.length < 2 || description.length > 160 || !UNITS.has(unit)) {
      return { error: "Every line needs a description and a unit." };
    }
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
      return { error: "Every line needs a quantity greater than zero." };
    }
    lines.push({
      description,
      quantity,
      unit,
      cost: String(row.cost ?? "").trim(),
      sell: String(row.sell ?? "").trim(),
    });
  }
  return { lines };
}

async function prepareCard(
  session: NonNullable<Awaited<ReturnType<typeof readSession>>>,
  mode: RateMode,
): Promise<PreparedCard | { error: string }> {
  const cards = await session.client.from("rate_cards").select("id,created_at").order("created_at", { ascending: false }).limit(1);
  const existing = ((cards.data ?? []) as CardRow[])[0];
  if (cards.error) return { error: "The rate card list did not load." };
  if (mode === "saved") {
    if (!existing) return { error: "Choose a sample card, a blank card, or prices typed on the lines." };
    return { id: existing.id, mode };
  }
  if (mode === "sample" && !existing) {
    const id = await insertCard(session, true);
    if (!id) return { error: "The sample rate card was not created." };
    return { id, mode };
  }
  if (!existing && (mode === "blank" || mode === "manual" || mode === "sample")) {
    const id = await insertCard(session, false);
    if (!id) return { error: "The rate card was not created." };
    return { id, mode };
  }
  return { id: existing.id, mode };
}

async function insertCard(
  session: NonNullable<Awaited<ReturnType<typeof readSession>>>,
  withSample: boolean,
): Promise<string | null> {
  const id = crypto.randomUUID();
  const card = await session.client.from("rate_cards").insert({
    id,
    owner_id: session.userId,
    is_demo: false,
    trade_name: "Painting",
    card_name: withSample ? "Sample painting rates" : "My rate card",
  });
  if (card.error) return null;
  if (!withSample) return id;
  const items = await session.client.from("rate_card_items").insert(
    SAMPLE_RATES.map((item) => ({
      id: crypto.randomUUID(),
      rate_card_id: id,
      task_name: item.task_name,
      unit_label: item.unit_label,
      unit_cost_cents: item.unit_cost_cents,
      unit_sell_cents: item.unit_sell_cents,
    })),
  );
  if (items.error) {
    await session.client.from("rate_cards").delete().eq("id", id);
    return null;
  }
  return id;
}

async function priceDraftLine(
  session: NonNullable<Awaited<ReturnType<typeof readSession>>>,
  card: PreparedCard,
  line: DraftLine,
) {
  const empty = { itemId: null, method: null, unitCost: null, unitSell: null, lineCost: null, lineSell: null };
  if (card.mode === "blank") return empty;
  if (card.mode === "manual") {
    if (!line.cost && !line.sell) return empty;
    if (!line.cost || !line.sell) {
      return { ...empty, error: "Enter both a cost and a client price, or leave both blank." };
    }
    const unitCost = dollarsToCents(line.cost);
    const unitSell = dollarsToCents(line.sell);
    if (unitCost === null || unitSell === null) {
      return { ...empty, error: "Use prices like 1.70, with at most two decimals." };
    }
    const itemId = crypto.randomUUID();
    const item = await session.client.from("rate_card_items").insert({
      id: itemId,
      rate_card_id: card.id,
      task_name: line.description,
      unit_label: line.unit,
      unit_cost_cents: unitCost,
      unit_sell_cents: unitSell,
    });
    if (item.error) return { ...empty, error: "That rate was not saved on the card." };
    return {
      itemId,
      method: "manual" as const,
      unitCost,
      unitSell,
      lineCost: Math.round(line.quantity * unitCost),
      lineSell: Math.round(line.quantity * unitSell),
    };
  }
  return matchPrice(card.id, line.description, line.quantity, line.unit, session);
}

async function matchPrice(
  cardId: string,
  description: string,
  quantity: number,
  unit: string,
  session: NonNullable<Awaited<ReturnType<typeof readSession>>>,
) {
  const matched = await adminClient().rpc("match_scope_line", { card_id: cardId, phrase: description, unit });
  const hit = (matched.data?.[0] ?? null) as { rate_card_item_id?: string; method?: "fts" | "trgm" } | null;
  if (!hit?.rate_card_item_id) {
    return { itemId: null, method: null, unitCost: null, unitSell: null, lineCost: null, lineSell: null };
  }
  const item = await session.client
    .from("rate_card_items")
    .select("unit_cost_cents,unit_sell_cents")
    .eq("id", hit.rate_card_item_id)
    .maybeSingle();
  const unitCost = (item.data?.unit_cost_cents as number | undefined) ?? null;
  const unitSell = (item.data?.unit_sell_cents as number | undefined) ?? null;
  return {
    itemId: hit.rate_card_item_id,
    method: hit.method ?? null,
    unitCost,
    unitSell,
    lineCost: unitCost === null ? null : Math.round(quantity * unitCost),
    lineSell: unitSell === null ? null : Math.round(quantity * unitSell),
  };
}

async function openSlug(project: string, revision: number): Promise<string> {
  const admin = adminClient();
  const root = shareSlug(project, revision);
  for (let extra = 0; extra < 20; extra += 1) {
    const candidate = extra === 0 ? root : `${root}-${extra + 1}`;
    const found = await admin.from("bids").select("id").eq("share_slug", candidate).maybeSingle();
    if (!found.data) return candidate;
  }
  return `${root}-${crypto.randomUUID().slice(0, 8)}`;
}
