"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/app/lib/admin";
import { writableRevision, type WritableBid } from "@/app/lib/bid-access";
import { formatCents } from "@/app/lib/money";
import { parseGcMessage, type KnownLine } from "@/app/lib/parse-gc-message";
import type { DemoActionState } from "@/app/actions/demo";

type LineRef = {
  bid_id: string;
  line_key: string;
  description: string;
  quantity: number | string;
  unit_label: string;
  sort_order: number;
};

type PriceRow = {
  sell_total_cents: number | null;
  unmatched: string | null;
  added_count: number;
};

const UNITS = new Set(["sqft", "lnft", "each"]);

export async function applyGcMessage(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const bid = await writableRevision(String(formData.get("bidId") ?? ""));
  if (!bid) return { tone: "error", message: "This revision cannot take a GC message." };

  const text = String(formData.get("message") ?? "").trim();
  if (text.length < 8 || text.length > 4000) {
    return { tone: "error", message: "Paste a GC note between 8 and 4,000 characters." };
  }

  const admin = adminClient();
  const linesResult = await admin
    .from("bid_lines")
    .select("bid_id,line_key,description,quantity,unit_label,sort_order")
    .in("bid_id", [bid.previous_bid_id, bid.id]);
  if (linesResult.error) return { tone: "error", message: "The revision lines could not be read." };

  const lines = (linesResult.data ?? []) as LineRef[];
  const known = uniqueLines(lines);
  const ops = parseGcMessage(text, known);
  if (ops.length === 0) {
    return {
      tone: "error",
      message: "No scope lines were recognized. Use “walls to 540 sqft”, “Remove …”, or “Add …, 40 sqft”.",
    };
  }

  const onRevision = new Map(
    lines.filter((line) => line.bid_id === bid.id).map((line) => [line.line_key, line]),
  );
  const sent = new Map(
    lines.filter((line) => line.bid_id === bid.previous_bid_id).map((line) => [line.line_key, line]),
  );
  let sort = Math.max(0, ...[...onRevision.values()].map((line) => line.sort_order));

  for (const op of ops) {
    if (op.kind === "remove") {
      if (!onRevision.has(op.lineKey)) continue;
      const removed = await admin.from("bid_lines").delete().eq("bid_id", bid.id).eq("line_key", op.lineKey);
      if (removed.error) return { tone: "error", message: "A removed line could not be updated." };
      onRevision.delete(op.lineKey);
      continue;
    }

    if (op.kind === "quantity") {
      const current = onRevision.get(op.lineKey) ?? sent.get(op.lineKey);
      if (!current || current.unit_label !== op.unit || op.quantity <= 0 || op.quantity > 100000) {
        return { tone: "error", message: "A quantity update did not match a line on this job." };
      }
      const previous = sent.get(op.lineKey);
      const changeKind =
        previous && Number(previous.quantity) === op.quantity ? "unchanged" : "quantity_changed";
      if (onRevision.has(op.lineKey)) {
        const updated = await admin
          .from("bid_lines")
          .update({ quantity: op.quantity, change_kind: changeKind })
          .eq("bid_id", bid.id)
          .eq("line_key", op.lineKey);
        if (updated.error) return { tone: "error", message: "A quantity update could not be saved." };
      }
      continue;
    }

    if (!UNITS.has(op.unit) || op.quantity <= 0 || op.quantity > 100000 || op.description.length > 160) {
      return { tone: "error", message: "An added line needs a short description, a quantity, and a unit." };
    }
    sort += 1;
    const inserted = await admin.from("bid_lines").insert({
      id: crypto.randomUUID(),
      bid_id: bid.id,
      line_key: `custom-${crypto.randomUUID().slice(0, 8)}`,
      description: op.description,
      quantity: op.quantity,
      unit_label: op.unit,
      change_kind: "added",
      sort_order: sort,
    });
    if (inserted.error) return { tone: "error", message: "An added line could not be saved." };
  }

  await admin
    .from("bid_lines")
    .update({
      unit_cost_cents: null,
      unit_sell_cents: null,
      line_cost_cents: null,
      line_sell_cents: null,
      match_method: null,
      rate_card_item_id: null,
    })
    .eq("bid_id", bid.id);
  await admin
    .from("bids")
    .update({ status: "incoming", sell_total_cents: null, cost_total_cents: null })
    .eq("id", bid.id);

  const priced = await admin.rpc("price_gap", { target_bid_id: bid.id });
  refreshBid(bid);
  if (priced.error) {
    return { tone: "error", message: "The lines were saved, and pricing the gap failed." };
  }
  const row = (priced.data?.[0] ?? null) as PriceRow | null;
  if (!row) return { tone: "error", message: "The lines were saved, and pricing returned no result." };
  if (row.unmatched) {
    return {
      tone: "error",
      message: `Lines updated. No rate matches “${row.unmatched}”. Add that task, then Price the gap.`,
    };
  }
  return {
    tone: "status",
    message: `Applied the GC note and priced ${row.added_count} new lines. Client total ${formatCents(row.sell_total_cents)}.`,
  };
}

function uniqueLines(lines: LineRef[]): KnownLine[] {
  const map = new Map<string, KnownLine>();
  for (const line of lines) {
    map.set(line.line_key, { lineKey: line.line_key, description: line.description });
  }
  return [...map.values()];
}

function refreshBid(bid: WritableBid) {
  revalidatePath(bid.is_demo ? "/demo" : `/b/${bid.id}`);
  revalidatePath("/dashboard");
  if (bid.share_slug) revalidatePath(`/quote/${bid.share_slug}`);
}
