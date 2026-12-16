import { connection } from "next/server";
import { readSession } from "@/app/lib/session";
import {
  BID_COLUMNS,
  LINE_COLUMNS,
  RATE_COLUMNS,
  type BidRow,
  type LineRow,
  type OakStreet,
  type RateItem,
} from "@/app/lib/oak-street";

export async function loadOwnerJob(bidId: string): Promise<
  { ok: true; data: OakStreet } | { ok: false; message: string; signedOut?: boolean }
> {
  await connection();
  const session = await readSession();
  if (!session) {
    return { ok: false, signedOut: true, message: "Sign in to open this rate card." };
  }

  const bidResult = await session.client.from("bids").select(BID_COLUMNS).eq("id", bidId).maybeSingle();
  if (bidResult.error) {
    return { ok: false, message: `This bid did not load (${bidResult.error.code}).` };
  }
  const revision2 = bidResult.data as BidRow | null;
  if (!revision2 || revision2.is_demo) {
    return { ok: false, message: "This saved bid is not on your account." };
  }
  if (!revision2.previous_bid_id) {
    const [linesResult, ratesResult] = await Promise.all([
      session.client.from("bid_lines").select(LINE_COLUMNS).eq("bid_id", revision2.id).order("sort_order", { ascending: true }),
      session.client
        .from("rate_card_items")
        .select(RATE_COLUMNS)
        .eq("rate_card_id", revision2.rate_card_id)
        .order("task_name", { ascending: true }),
    ]);
    if (linesResult.error) return { ok: false, message: `The scope lines did not load (${linesResult.error.code}).` };
    if (ratesResult.error) return { ok: false, message: `The rate card did not load (${ratesResult.error.code}).` };
    const lines = (linesResult.data ?? []) as LineRow[];
    return {
      ok: true,
      data: {
        revision1: revision2,
        revision2,
        lines1: [],
        lines2: lines,
        rateItems: (ratesResult.data ?? []) as RateItem[],
        estimateOnly: true,
      },
    };
  }

  const [previousResult, linesResult, ratesResult] = await Promise.all([
    session.client.from("bids").select(BID_COLUMNS).eq("id", revision2.previous_bid_id).maybeSingle(),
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

  if (previousResult.error || !previousResult.data) {
    return { ok: false, message: "The sent bid on this account did not load." };
  }
  if (linesResult.error) return { ok: false, message: `The scope lines did not load (${linesResult.error.code}).` };
  if (ratesResult.error) return { ok: false, message: `The rate card did not load (${ratesResult.error.code}).` };

  const lines = (linesResult.data ?? []) as LineRow[];
  const bySort = (a: LineRow, b: LineRow) => a.sort_order - b.sort_order;

  return {
    ok: true,
    data: {
      revision1: previousResult.data as BidRow,
      revision2,
      lines1: lines.filter((line) => line.bid_id === revision2.previous_bid_id).sort(bySort),
      lines2: lines.filter((line) => line.bid_id === revision2.id).sort(bySort),
      rateItems: (ratesResult.data ?? []) as RateItem[],
    },
  };
}
