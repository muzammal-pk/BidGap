"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/app/lib/admin";
import { writableRevision } from "@/app/lib/bid-access";
import { dollarsToCents } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";
import type { DemoActionState } from "@/app/actions/demo";

const UNITS = new Set(["sqft", "lnft", "each"]);

export async function saveRateItem(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const bid = await writableRevision(String(formData.get("bidId") ?? ""));
  if (!bid) return { tone: "error", message: "This rate card cannot be edited." };

  const parsed = parseRate(formData);
  if (!parsed.ok) return { tone: "error", message: parsed.message };
  const { task, unit, cost, sell, itemId } = parsed;

  if (itemId) {
    const saved = bid.is_demo
      ? await adminClient()
          .from("rate_card_items")
          .update({ task_name: task, unit_label: unit, unit_cost_cents: cost, unit_sell_cents: sell })
          .eq("id", itemId)
          .eq("rate_card_id", bid.rate_card_id)
      : await ownerUpdate(itemId, bid.rate_card_id, task, unit, cost, sell);
    if (!saved) return { tone: "error", message: "That task was not saved." };
  } else {
    const created = await insertItem(bid.is_demo, bid.rate_card_id, task, unit, cost, sell);
    if (!created) return { tone: "error", message: "That task was not added." };
  }

  revalidatePath(bid.is_demo ? "/demo" : `/b/${bid.id}`);
  return { tone: "status", message: `Saved “${task}”. Quoted lines keep their prices until you reprice them.` };
}

export async function addPrimerExample(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const data = new FormData();
  data.set("bidId", String(formData.get("bidId") ?? ""));
  data.set("task", "Primer coat");
  data.set("unit", "sqft");
  data.set("cost", "0.45");
  data.set("sell", "0.95");
  return saveRateItem(null, data);
}

export async function saveOwnedRate(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const session = await readSession();
  if (!session) return { tone: "error", message: "Sign in to change your rate card." };
  const parsed = parseRate(formData);
  if (!parsed.ok) return { tone: "error", message: parsed.message };

  const cardId = await ensureOwnedCard(session);
  if (!cardId) return { tone: "error", message: "Your rate card was not available." };

  if (parsed.itemId) {
    const found = await session.client.from("rate_card_items").select("id").eq("id", parsed.itemId).eq("rate_card_id", cardId);
    if ((found.data ?? []).length === 0) return { tone: "error", message: "That rate is not on your card." };
    const saved = await ownerUpdate(parsed.itemId, cardId, parsed.task, parsed.unit, parsed.cost, parsed.sell);
    if (!saved) return { tone: "error", message: "That task was not saved." };
  } else {
    const created = await insertItem(false, cardId, parsed.task, parsed.unit, parsed.cost, parsed.sell);
    if (!created) return { tone: "error", message: "That task was not added." };
  }

  revalidatePath("/dashboard/rates");
  return {
    tone: "status",
    message: `Saved “${parsed.task}”. Quoted lines keep their prices until you reprice them.`,
  };
}

export async function deleteOwnedRate(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const session = await readSession();
  if (!session) return { tone: "error", message: "Sign in to change your rate card." };
  const itemId = String(formData.get("itemId") ?? "");
  const cardId = await currentCardId(session);
  if (!cardId) return { tone: "error", message: "That rate is not on your card." };

  const found = await session.client
    .from("rate_card_items")
    .select("id,task_name")
    .eq("id", itemId)
    .eq("rate_card_id", cardId);
  const row = ((found.data ?? [])[0] ?? null) as { id: string; task_name: string } | null;
  if (!row) return { tone: "error", message: "That rate is not on your card." };

  const removed = await session.client.from("rate_card_items").delete().eq("id", row.id).eq("rate_card_id", cardId);
  if (removed.error) {
    const code = "code" in removed.error ? String(removed.error.code) : "";
    const text = removed.error.message ?? "";
    if (code === "23503" || /foreign key/i.test(text)) {
      return {
        tone: "error",
        message: "This rate is still linked to a quoted line. The quoted price was left unchanged.",
      };
    }
    return { tone: "error", message: "That rate was not removed." };
  }

  revalidatePath("/dashboard/rates");
  return { tone: "status", message: `Removed “${row.task_name}”. Quoted prices were left as they are.` };
}

function parseRate(formData: FormData):
  | { ok: true; task: string; unit: string; cost: number; sell: number; itemId: string }
  | { ok: false; message: string } {
  const task = String(formData.get("task") ?? "").replace(/\s+/g, " ").trim();
  const unit = String(formData.get("unit") ?? "");
  const cost = dollarsToCents(String(formData.get("cost") ?? ""));
  const sell = dollarsToCents(String(formData.get("sell") ?? ""));
  const itemId = String(formData.get("itemId") ?? "");
  if (task.length < 2 || task.length > 80) {
    return { ok: false, message: "Enter a task name between 2 and 80 characters." };
  }
  if (!UNITS.has(unit) || cost === null || sell === null) {
    return { ok: false, message: "Enter a unit, a cost, and a sell price like 0.45 and 0.95." };
  }
  return { ok: true, task, unit, cost, sell, itemId };
}

async function currentCardId(session: NonNullable<Awaited<ReturnType<typeof readSession>>>): Promise<string | null> {
  const cards = await session.client.from("rate_cards").select("id").order("created_at", { ascending: false }).limit(1);
  const row = ((cards.data ?? [])[0] ?? null) as { id: string } | null;
  return row?.id ?? null;
}

async function ensureOwnedCard(session: NonNullable<Awaited<ReturnType<typeof readSession>>>): Promise<string | null> {
  const existing = await currentCardId(session);
  if (existing) return existing;
  const id = crypto.randomUUID();
  const card = await session.client.from("rate_cards").insert({
    id,
    owner_id: session.userId,
    is_demo: false,
    trade_name: "Painting",
    card_name: "My rate card",
  });
  return card.error ? null : id;
}

async function ownerUpdate(
  itemId: string,
  cardId: string,
  task: string,
  unit: string,
  cost: number,
  sell: number,
): Promise<boolean> {
  const session = await readSession();
  if (!session) return false;
  const result = await session.client
    .from("rate_card_items")
    .update({ task_name: task, unit_label: unit, unit_cost_cents: cost, unit_sell_cents: sell })
    .eq("id", itemId)
    .eq("rate_card_id", cardId);
  return !result.error;
}

async function insertItem(
  demo: boolean,
  cardId: string,
  task: string,
  unit: string,
  cost: number,
  sell: number,
): Promise<boolean> {
  const row = {
    id: crypto.randomUUID(),
    rate_card_id: cardId,
    task_name: task,
    unit_label: unit,
    unit_cost_cents: cost,
    unit_sell_cents: sell,
  };
  if (demo) {
    const result = await adminClient().from("rate_card_items").insert(row);
    return !result.error;
  }
  const session = await readSession();
  if (!session) return false;
  const result = await session.client.from("rate_card_items").insert(row);
  return !result.error;
}
