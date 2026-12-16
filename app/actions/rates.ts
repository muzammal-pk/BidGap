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

  const task = String(formData.get("task") ?? "").replace(/\s+/g, " ").trim();
  const unit = String(formData.get("unit") ?? "");
  const cost = dollarsToCents(String(formData.get("cost") ?? ""));
  const sell = dollarsToCents(String(formData.get("sell") ?? ""));
  const itemId = String(formData.get("itemId") ?? "");
  if (task.length < 2 || task.length > 80) {
    return { tone: "error", message: "Enter a task name between 2 and 80 characters." };
  }
  if (!UNITS.has(unit) || cost === null || sell === null) {
    return { tone: "error", message: "Enter a unit, a cost, and a sell price like 0.45 and 0.95." };
  }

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

  revalidatePath(bid.is_demo ? "/" : `/b/${bid.id}`);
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
