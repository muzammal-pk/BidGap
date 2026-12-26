"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/app/lib/admin";
import { priceUnmatched } from "@/app/actions/pricing";
import { writableBid } from "@/app/lib/bid-access";
import { formatCents } from "@/app/lib/money";
import { REV2_ID } from "@/app/lib/oak-street";

export type DemoActionState = {
  message: string;
  tone: "status" | "error";
} | null;

type PriceRow = {
  sell_total_cents: number | null;
  cost_total_cents: number | null;
  added_count: number;
  unmatched: string | null;
};

export async function runDemo(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const intent = formData.get("intent");
  if (intent === "reset") return resetDemo();
  if (intent === "price") return priceGap(String(formData.get("bidId") ?? REV2_ID));
  return { tone: "error", message: "That action is not available." };
}

async function demoBid() {
  const admin = adminClient();
  const bid = await admin.from("bids").select("id,is_demo").eq("id", REV2_ID).maybeSingle();
  if (bid.error || !bid.data?.is_demo) return null;
  return admin;
}

async function priceGap(bidId: string): Promise<DemoActionState> {
  const bid = await writableBid(bidId);
  if (!bid) {
    return { tone: "error", message: "This revision cannot be priced from this screen." };
  }
  if (!bid.previous_bid_id) return priceUnmatched(bid);

  const admin = adminClient();
  const result = await admin.rpc("price_gap", { target_bid_id: bid.id });
  if (result.error) {
    return {
      tone: "error",
      message: "Pricing the gap failed. The Oak Street lines were left unchanged.",
    };
  }

  const row = (result.data?.[0] ?? null) as PriceRow | null;
  if (!row) {
    return { tone: "error", message: "Pricing the gap returned no result." };
  }
  if (row.unmatched) {
    return {
      tone: "error",
      message: `No rate matches “${row.unmatched}”. That line is still unpriced.`,
    };
  }

  revalidatePath(bid.is_demo ? "/demo" : `/b/${bid.id}`);
  revalidatePath("/dashboard");
  if (bid.share_slug) revalidatePath(`/quote/${bid.share_slug}`);
  return {
    tone: "status",
    message:
      row.added_count === 0
        ? `Quoted prices stayed in place. Client total ${formatCents(row.sell_total_cents)}.`
        : `Priced ${row.added_count} new lines. Client total ${formatCents(row.sell_total_cents)}.`,
  };
}

const UNITS = new Set(["sqft", "lnft", "each"]);

export async function addScopeLine(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const description = String(formData.get("description") ?? "").replace(/\s+/g, " ").trim();
  const quantity = Number(formData.get("quantity"));
  const unit = String(formData.get("unit") ?? "");
  if (description.length < 2 || description.length > 160) {
    return { tone: "error", message: "Enter a scope line between 2 and 160 characters." };
  }
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
    return { tone: "error", message: "Enter a quantity greater than zero." };
  }
  if (!UNITS.has(unit)) {
    return { tone: "error", message: "Choose sqft, lnft, or each." };
  }

  const bid = await writableBid(String(formData.get("bidId") ?? REV2_ID));
  if (!bid) {
    return { tone: "error", message: "This revision cannot take a new line." };
  }

  const admin = adminClient();
  const latest = await admin
    .from("bid_lines")
    .select("sort_order")
    .eq("bid_id", bid.id)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latest.error) {
    return { tone: "error", message: "The new line could not be added." };
  }

  const inserted = await admin.from("bid_lines").insert({
    id: crypto.randomUUID(),
    bid_id: bid.id,
    line_key: `custom-${crypto.randomUUID().slice(0, 8)}`,
    description,
    quantity,
    unit_label: unit,
    change_kind: bid.previous_bid_id ? "added" : "original",
    sort_order: ((latest.data?.sort_order as number | undefined) ?? 0) + 1,
  });
  if (inserted.error) {
    return { tone: "error", message: "The new line could not be added." };
  }

  await admin
    .from("bids")
    .update({ status: "incoming", sell_total_cents: null, cost_total_cents: null })
    .eq("id", bid.id);

  revalidatePath(bid.is_demo ? "/demo" : `/b/${bid.id}`);
  return {
    tone: "status",
    message: `Added “${description}”. Price the gap to match it.`,
  };
}

async function resetDemo(): Promise<DemoActionState> {
  const admin = await demoBid();
  if (!admin) {
    return { tone: "error", message: "Only the Oak Street demo can be reset." };
  }

  const result = await admin.rpc("reset_demo_bid", { target_bid_id: REV2_ID });
  if (result.error) {
    return { tone: "error", message: "Reset failed. Reload the page and try again." };
  }

  revalidatePath("/demo");
  revalidatePath("/quote/oak-street-rev-2");
  revalidatePath("/dashboard");
  return {
    tone: "status",
    message: "Revision 2, the rate card, and the approval are back to the demo snapshot.",
  };
}
