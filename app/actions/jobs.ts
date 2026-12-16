"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminClient } from "@/app/lib/admin";
import { readSession } from "@/app/lib/session";
import type { DemoActionState } from "@/app/actions/demo";

const UNITS = new Set(["sqft", "lnft", "each"]);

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
  const client = String(formData.get("client") ?? "").replace(/\s+/g, " ").trim();
  const description = String(formData.get("description") ?? "").replace(/\s+/g, " ").trim();
  const quantity = Number(formData.get("quantity"));
  const unit = String(formData.get("unit") ?? "");
  if (project.length < 2 || project.length > 80 || client.length < 2 || client.length > 120) {
    return { tone: "error", message: "Enter a project name and a client name." };
  }
  if (description.length < 2 || description.length > 160 || !UNITS.has(unit)) {
    return { tone: "error", message: "Enter the first scope line, a quantity, and a unit." };
  }
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) {
    return { tone: "error", message: "Enter a quantity greater than zero." };
  }

  const cards = await session.client
    .from("rate_cards")
    .select("id,created_at")
    .order("created_at", { ascending: false })
    .limit(1);
  const card = ((cards.data ?? []) as CardRow[])[0];
  if (cards.error || !card) {
    return { tone: "error", message: "Save the Oak Street rate card onto your account first." };
  }

  const sentId = crypto.randomUUID();
  const nextId = crypto.randomUUID();
  const shareSlug = crypto.randomUUID();
  const sent = await session.client.from("bids").insert({
    id: sentId,
    owner_id: session.userId,
    rate_card_id: card.id,
    is_demo: false,
    project_name: project,
    client_name: client,
    revision: 1,
    status: "sent",
    share_slug: null,
  });
  if (sent.error) return { tone: "error", message: "The job was not created." };

  const matched = await adminClient().rpc("match_scope_line", { card_id: card.id, phrase: description });
  const hit = (matched.data?.[0] ?? null) as { rate_card_item_id: string; method: string } | null;
  let unitCost: number | null = null;
  let unitSell: number | null = null;
  if (hit) {
    const item = await session.client
      .from("rate_card_items")
      .select("unit_cost_cents,unit_sell_cents")
      .eq("id", hit.rate_card_item_id)
      .maybeSingle();
    unitCost = (item.data?.unit_cost_cents as number | undefined) ?? null;
    unitSell = (item.data?.unit_sell_cents as number | undefined) ?? null;
  }
  const lineCost = unitCost === null ? null : Math.round(quantity * unitCost);
  const lineSell = unitSell === null ? null : Math.round(quantity * unitSell);
  const line = await session.client.from("bid_lines").insert({
    id: crypto.randomUUID(),
    bid_id: sentId,
    line_key: "line-1",
    description,
    quantity,
    unit_label: unit,
    change_kind: "original",
    sort_order: 1,
    rate_card_item_id: hit?.rate_card_item_id ?? null,
    match_method: hit?.method ?? null,
    unit_cost_cents: unitCost,
    unit_sell_cents: unitSell,
    line_cost_cents: lineCost,
    line_sell_cents: lineSell,
  });
  if (line.error) return { tone: "error", message: "The first scope line was not saved." };
  if (lineSell !== null && lineCost !== null) {
    await session.client
      .from("bids")
      .update({ status: "sent", sell_total_cents: lineSell, cost_total_cents: lineCost })
      .eq("id", sentId);
  }

  const revision = await session.client.from("bids").insert({
    id: nextId,
    owner_id: session.userId,
    rate_card_id: card.id,
    is_demo: false,
    project_name: project,
    client_name: client,
    revision: 2,
    previous_bid_id: sentId,
    status: "incoming",
    share_slug: shareSlug,
  });
  if (revision.error) return { tone: "error", message: "The revision was not created." };
  const copied = await session.client.from("bid_lines").insert({
    id: crypto.randomUUID(),
    bid_id: nextId,
    line_key: "line-1",
    description,
    quantity,
    unit_label: unit,
    change_kind: "unchanged",
    sort_order: 1,
  });
  if (copied.error) return { tone: "error", message: "The revision line was not saved." };

  revalidatePath("/dashboard");
  redirect(`/b/${nextId}`);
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
    .select("line_key,description,quantity,unit_label,sort_order")
    .eq("bid_id", tip.id);
  if (lines.error) return { tone: "error", message: "The current scope could not be copied." };

  const nextId = crypto.randomUUID();
  const created = await session.client.from("bids").insert({
    id: nextId,
    owner_id: session.userId,
    rate_card_id: tip.rate_card_id,
    is_demo: false,
    project_name: tip.project_name,
    client_name: tip.client_name,
    revision: tip.revision + 1,
    previous_bid_id: tip.id,
    status: "incoming",
    share_slug: crypto.randomUUID(),
  });
  if (created.error) return { tone: "error", message: "The new revision was not created." };

  const copies = ((lines.data ?? []) as Array<Record<string, unknown>>).map((line) => ({
    id: crypto.randomUUID(),
    bid_id: nextId,
    line_key: line.line_key,
    description: line.description,
    quantity: line.quantity,
    unit_label: line.unit_label,
    change_kind: "unchanged",
    sort_order: line.sort_order,
  }));
  if (copies.length > 0) {
    const inserted = await session.client.from("bid_lines").insert(copies);
    if (inserted.error) return { tone: "error", message: "The revision lines were not copied." };
  }

  revalidatePath("/dashboard");
  redirect(`/b/${nextId}`);
}
