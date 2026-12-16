import { adminClient } from "@/app/lib/admin";
import { REV2_ID } from "@/app/lib/oak-street";
import { readSession } from "@/app/lib/session";

export type WritableBid = {
  id: string;
  is_demo: boolean;
  owner_id: string | null;
  previous_bid_id: string | null;
  share_slug: string | null;
  rate_card_id: string;
};

export async function writableBid(bidId: string): Promise<WritableBid | null> {
  const admin = adminClient();
  const result = await admin
    .from("bids")
    .select("id,is_demo,owner_id,previous_bid_id,share_slug,rate_card_id")
    .eq("id", bidId)
    .maybeSingle();
  const bid = result.data as {
    id: string;
    is_demo: boolean;
    owner_id: string | null;
    previous_bid_id: string | null;
    share_slug: string | null;
    rate_card_id: string;
  } | null;
  if (!bid) return null;
  const revision: WritableBid = {
    id: bid.id,
    is_demo: bid.is_demo,
    owner_id: bid.owner_id,
    previous_bid_id: bid.previous_bid_id,
    share_slug: bid.share_slug,
    rate_card_id: bid.rate_card_id,
  };
  if (revision.is_demo) return revision.id === REV2_ID ? revision : null;

  const session = await readSession();
  if (!session || session.userId !== revision.owner_id) return null;
  return revision;
}

export async function writableRevision(bidId: string): Promise<WritableBid | null> {
  const bid = await writableBid(bidId);
  if (!bid?.previous_bid_id) return null;
  return bid;
}
