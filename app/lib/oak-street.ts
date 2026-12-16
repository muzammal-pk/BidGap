import { connection } from "next/server";
import { adminClient } from "@/app/lib/admin";

export const REV1_ID = "22222222-2222-4222-8222-222222222222";
export const REV2_ID = "33333333-3333-4333-8333-333333333333";

export type ChangeKind = "added" | "quantity_changed" | "unchanged" | "original";

export type BidRow = {
  id: string;
  project_name: string;
  client_name: string;
  revision: number;
  status: string;
  sell_total_cents: number | null;
  cost_total_cents: number | null;
  is_demo: boolean;
  share_slug: string | null;
  rate_card_id: string;
  previous_bid_id: string | null;
  approval_status?: string | null;
  created_at?: string | null;
};

export type RateItem = {
  id: string;
  task_name: string;
  unit_label: string;
  unit_cost_cents: number;
  unit_sell_cents: number;
};

export type MatchMethod = "carry" | "fts" | "trgm" | "manual";

export type LineRow = {
  id: string;
  bid_id: string;
  line_key: string;
  description: string;
  quantity: number | string;
  unit_label: string;
  change_kind: ChangeKind;
  sort_order: number;
  match_method: MatchMethod | null;
  unit_sell_cents: number | null;
  line_sell_cents: number | null;
  unit_cost_cents: number | null;
  line_cost_cents: number | null;
};

export type OakStreet = {
  revision1: BidRow;
  revision2: BidRow;
  lines1: LineRow[];
  lines2: LineRow[];
  rateItems: RateItem[];
  estimateOnly?: boolean;
};

type LoadResult = { ok: true; data: OakStreet } | { ok: false; message: string };

export const BID_COLUMNS =
  "id,project_name,client_name,revision,status,sell_total_cents,cost_total_cents,is_demo,share_slug,rate_card_id,previous_bid_id,approval_status,created_at";
export const RATE_COLUMNS = "id,task_name,unit_label,unit_cost_cents,unit_sell_cents";
const DEMO_CARD_ID = "11111111-1111-4111-8111-111111111111";
export const LINE_COLUMNS =
  "id,bid_id,line_key,description,quantity,unit_label,change_kind,sort_order,match_method,unit_sell_cents,line_sell_cents,unit_cost_cents,line_cost_cents";

export async function loadOakStreet(): Promise<LoadResult> {
  await connection();

  if (!process.env.AMPLIFY_BACKEND_URL) {
    return {
      ok: false,
      message: "AMPLIFY_BACKEND_URL is not set. Start the app with aws amplifygen3 local run.",
    };
  }

  const admin = adminClient();

  const [bidsResult, linesResult, ratesResult] = await Promise.all([
    admin.from("bids").select(BID_COLUMNS).eq("is_demo", true).in("id", [REV1_ID, REV2_ID]),
    admin
      .from("bid_lines")
      .select(LINE_COLUMNS)
      .in("bid_id", [REV1_ID, REV2_ID])
      .order("sort_order", { ascending: true }),
    admin
      .from("rate_card_items")
      .select(RATE_COLUMNS)
      .eq("rate_card_id", DEMO_CARD_ID)
      .order("task_name", { ascending: true }),
  ]);

  if (bidsResult.error) {
    return { ok: false, message: `The bids did not load (${bidsResult.error.code}).` };
  }
  if (linesResult.error) {
    return { ok: false, message: `The scope lines did not load (${linesResult.error.code}).` };
  }
  if (ratesResult.error) {
    return { ok: false, message: `The rate card did not load (${ratesResult.error.code}).` };
  }

  const bids = (bidsResult.data ?? []) as BidRow[];
  const lines = (linesResult.data ?? []) as LineRow[];
  const rateItems = (ratesResult.data ?? []) as RateItem[];
  const revision1 = bids.find((bid) => bid.id === REV1_ID && bid.is_demo);
  const revision2 = bids.find((bid) => bid.id === REV2_ID && bid.is_demo);

  if (!revision1 || !revision2) {
    return {
      ok: false,
      message: "The Oak Street demo bids are missing. Apply the migrations, then reload.",
    };
  }

  const bySort = (a: LineRow, b: LineRow) => a.sort_order - b.sort_order;

  return {
    ok: true,
    data: {
      revision1,
      revision2,
      lines1: lines.filter((line) => line.bid_id === REV1_ID).sort(bySort),
      lines2: lines.filter((line) => line.bid_id === REV2_ID).sort(bySort),
      rateItems,
    },
  };
}
