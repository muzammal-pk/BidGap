"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/app/lib/admin";
import { writableBid } from "@/app/lib/bid-access";
import { readSession } from "@/app/lib/session";

const UNITS = new Set(["sqft", "lnft", "each"]);

type ActionState = { tone: "status" | "error"; message: string };

type StoredLine = {
  id: string;
  line_key: string;
  change_kind: string;
  unit_cost_cents: number | null;
  unit_sell_cents: number | null;
};

export async function updateScopeLine(
  _previous: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  const bid = await writableBid(String(formData.get("bidId") ?? ""));
  if (!bid) return { tone: "error", message: "This line cannot be edited from this screen." };

  const lineId = String(formData.get("lineId") ?? "");
  const description = String(formData.get("description") ?? "").replace(/\s+/g, " ").trim();
  const quantity = Number(formData.get("quantity"));
  const unit = String(formData.get("unit") ?? "");
  if (!lineId) return { tone: "error", message: "Choose a line to edit." };
  if (description.length < 2 || description.length > 160) {
    return { tone: "error", message: "Enter a scope line between 2 and 160 characters." };
  }
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
    return { tone: "error", message: "Enter a quantity greater than zero and at most 100,000." };
  }
  if (!UNITS.has(unit)) return { tone: "error", message: "Choose sqft, lnft, or each." };

  const current = await adminClient()
    .from("bid_lines")
    .select("id,line_key,change_kind,unit_cost_cents,unit_sell_cents")
    .eq("id", lineId)
    .eq("bid_id", bid.id)
    .maybeSingle();
  const line = current.data as StoredLine | null;
  if (current.error || !line) return { tone: "error", message: "That line is not on this quote." };

  const priced = line.unit_cost_cents !== null && line.unit_sell_cents !== null;
  const patch: Record<string, string | number | null> = {
    description,
    quantity,
    unit_label: unit,
    change_kind: await nextKind(bid.previous_bid_id, line, quantity, unit),
  };
  if (priced) {
    patch.line_cost_cents = Math.round(quantity * line.unit_cost_cents!);
    patch.line_sell_cents = Math.round(quantity * line.unit_sell_cents!);
  }

  const saved = bid.is_demo
    ? await adminClient().from("bid_lines").update(patch).eq("id", lineId).eq("bid_id", bid.id)
    : await sessionUpdate(lineId, bid.id, patch);
  if (!saved) return { tone: "error", message: "The line was not saved." };

  await refreshBid(bid.id, bid.is_demo);
  revalidatePath(bid.is_demo ? "/demo" : `/b/${bid.id}`);
  revalidatePath("/dashboard");
  if (bid.share_slug) revalidatePath(`/quote/${bid.share_slug}`);
  return {
    tone: "status",
    message: priced
      ? "Saved the line. The quoted unit price is unchanged, and the line total uses the new quantity."
      : "Saved the line. It is still unpriced.",
  };
}

async function nextKind(
  previousBidId: string | null,
  line: StoredLine,
  quantity: number,
  unit: string,
): Promise<string> {
  if (!previousBidId || line.change_kind === "added" || line.change_kind === "original") return line.change_kind;
  const previous = await adminClient()
    .from("bid_lines")
    .select("quantity,unit_label")
    .eq("bid_id", previousBidId)
    .eq("line_key", line.line_key)
    .maybeSingle();
  const source = previous.data as { quantity: number | string; unit_label: string } | null;
  if (!source) return line.change_kind;
  const same = Number(source.quantity) === quantity && source.unit_label === unit;
  return same ? "unchanged" : "quantity_changed";
}

async function sessionUpdate(lineId: string, bidId: string, patch: Record<string, string | number | null>): Promise<boolean> {
  const session = await readSession();
  if (!session) return false;
  const result = await session.client.from("bid_lines").update(patch).eq("id", lineId).eq("bid_id", bidId);
  return !result.error;
}

async function refreshBid(bidId: string, demo: boolean): Promise<void> {
  const loaded = await adminClient()
    .from("bid_lines")
    .select("line_cost_cents,line_sell_cents")
    .eq("bid_id", bidId);
  const lines = (loaded.data ?? []) as Array<{ line_cost_cents: number | null; line_sell_cents: number | null }>;
  const complete = lines.length > 0 && lines.every((line) => line.line_cost_cents !== null && line.line_sell_cents !== null);
  const patch = {
    cost_total_cents: complete ? lines.reduce((sum, line) => sum + (line.line_cost_cents ?? 0), 0) : null,
    sell_total_cents: complete ? lines.reduce((sum, line) => sum + (line.line_sell_cents ?? 0), 0) : null,
    status: complete ? "priced" : "incoming",
  };
  if (demo) {
    await adminClient().from("bids").update(patch).eq("id", bidId);
    return;
  }
  const session = await readSession();
  if (!session) return;
  await session.client.from("bids").update(patch).eq("id", bidId);
}
