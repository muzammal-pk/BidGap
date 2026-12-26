import type { createClient } from "@aws-amplifygen3/backend-client-js";
import { BID_COLUMNS, LINE_COLUMNS, RATE_COLUMNS } from "@/app/lib/bid-columns";
import type { BidRow, LineRow, OakStreet, RateItem } from "@/app/lib/oak-street";

export type JobSession = {
  userId: string;
  client: Pick<ReturnType<typeof createClient>, "from">;
};

export type OwnedJobResult =
  | { ok: true; data: OakStreet }
  | { ok: false; message: string; reason: "forbidden" | "unavailable" };

type OwnedBid = BidRow & { owner_id: string | null };

export async function loadOwnedJob(session: JobSession, bidId: string): Promise<OwnedJobResult> {
  const bidResult = await session.client.from("bids").select(`${BID_COLUMNS},owner_id`).eq("id", bidId).maybeSingle();
  if (bidResult.error) {
    return { ok: false, reason: "unavailable", message: `This bid did not load (${bidResult.error.code}).` };
  }
  const loaded = bidResult.data as OwnedBid | null;
  if (!loaded || loaded.is_demo || loaded.owner_id !== session.userId) {
    return { ok: false, reason: "forbidden", message: "This saved bid is not on your account." };
  }
  const card = await ownedRateCard(session, loaded.rate_card_id);
  if (!card.ok) return card;
  const revision2 = withoutOwner(loaded);

  if (!revision2.previous_bid_id) {
    const [linesResult, ratesResult] = await Promise.all([
      session.client.from("bid_lines").select(LINE_COLUMNS).eq("bid_id", revision2.id).order("sort_order", { ascending: true }),
      session.client
        .from("rate_card_items")
        .select(RATE_COLUMNS)
        .eq("rate_card_id", revision2.rate_card_id)
        .order("task_name", { ascending: true }),
    ]);
    if (linesResult.error) return { ok: false, reason: "unavailable", message: `The scope lines did not load (${linesResult.error.code}).` };
    if (ratesResult.error) return { ok: false, reason: "unavailable", message: `The rate card did not load (${ratesResult.error.code}).` };
    return {
      ok: true,
      data: {
        revision1: revision2,
        revision2,
        lines1: [],
        lines2: (linesResult.data ?? []) as LineRow[],
        rateItems: (ratesResult.data ?? []) as RateItem[],
        estimateOnly: true,
      },
    };
  }

  const [previousResult, linesResult, ratesResult] = await Promise.all([
    session.client.from("bids").select(`${BID_COLUMNS},owner_id`).eq("id", revision2.previous_bid_id).maybeSingle(),
    session.client
      .from("bid_lines")
      .select(LINE_COLUMNS)
      .in("bid_id", [revision2.previous_bid_id, revision2.id])
      .order("sort_order", { ascending: true }),
    session.client
      .from("rate_card_items")
      .select(RATE_COLUMNS)
      .eq("rate_card_id", revision2.rate_card_id)
      .order("task_name", { ascending: true }),
  ]);

  const previous = previousResult.data as OwnedBid | null;
  if (previousResult.error || !previous || previous.is_demo || previous.owner_id !== session.userId) {
    return { ok: false, reason: "forbidden", message: "The sent bid on this account did not load." };
  }
  if (linesResult.error) return { ok: false, reason: "unavailable", message: `The scope lines did not load (${linesResult.error.code}).` };
  if (ratesResult.error) return { ok: false, reason: "unavailable", message: `The rate card did not load (${ratesResult.error.code}).` };

  const lines = (linesResult.data ?? []) as LineRow[];
  const bySort = (a: LineRow, b: LineRow) => a.sort_order - b.sort_order;
  return {
    ok: true,
    data: {
      revision1: withoutOwner(previous),
      revision2,
      lines1: lines.filter((line) => line.bid_id === revision2.previous_bid_id).sort(bySort),
      lines2: lines.filter((line) => line.bid_id === revision2.id).sort(bySort),
      rateItems: (ratesResult.data ?? []) as RateItem[],
    },
  };
}

async function ownedRateCard(
  session: JobSession,
  cardId: string,
): Promise<{ ok: true } | { ok: false; message: string; reason: "forbidden" | "unavailable" }> {
  const cardResult = await session.client.from("rate_cards").select("id,owner_id,is_demo").eq("id", cardId).maybeSingle();
  if (cardResult.error) {
    return { ok: false, reason: "unavailable", message: `The rate card did not load (${cardResult.error.code}).` };
  }
  const card = cardResult.data as { id?: string; owner_id?: string | null; is_demo?: boolean } | null;
  if (!card || card.is_demo || card.owner_id !== session.userId) {
    return { ok: false, reason: "forbidden", message: "This saved bid is not on your account." };
  }
  return { ok: true };
}

function withoutOwner(bid: OwnedBid): BidRow {
  const revision: BidRow = {
    id: bid.id,
    project_name: bid.project_name,
    client_name: bid.client_name,
    revision: bid.revision,
    status: bid.status,
    sell_total_cents: bid.sell_total_cents,
    cost_total_cents: bid.cost_total_cents,
    is_demo: bid.is_demo,
    share_slug: bid.share_slug,
    rate_card_id: bid.rate_card_id,
    previous_bid_id: bid.previous_bid_id,
    approval_status: bid.approval_status,
    created_at: bid.created_at,
  };
  return revision;
}
