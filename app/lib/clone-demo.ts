import { adminClient } from "@/app/lib/admin";
import { readSession } from "@/app/lib/session";
import { BID_COLUMNS, LINE_COLUMNS, RATE_COLUMNS, REV1_ID, REV2_ID } from "@/app/lib/oak-street";

type ItemRow = {
  id: string;
  task_name: string;
  unit_label: string;
  unit_cost_cents: number;
  unit_sell_cents: number;
};

type BidCopy = {
  id: string;
  project_name: string;
  client_name: string;
  revision: number;
  status: string;
  sell_total_cents: number | null;
  cost_total_cents: number | null;
  rate_card_id: string;
  previous_bid_id: string | null;
};

type LineCopy = {
  id: string;
  bid_id: string;
  line_key: string;
  description: string;
  quantity: number | string;
  unit_label: string;
  change_kind: string;
  sort_order: number;
  rate_card_item_id: string | null;
  match_method: string | null;
  unit_cost_cents: number | null;
  unit_sell_cents: number | null;
  line_cost_cents: number | null;
  line_sell_cents: number | null;
};

export async function cloneDemoForSession(): Promise<{ ok: true; bidId: string } | { ok: false; message: string }> {
  const session = await readSession();
  if (!session) return { ok: false, message: "Sign in before saving a rate card." };

  const admin = adminClient();
  const [cardResult, itemsResult, bidsResult, linesResult] = await Promise.all([
    admin.from("rate_cards").select("trade_name,card_name").eq("id", "11111111-1111-4111-8111-111111111111").maybeSingle(),
    admin.from("rate_card_items").select(RATE_COLUMNS).eq("rate_card_id", "11111111-1111-4111-8111-111111111111"),
    admin.from("bids").select(BID_COLUMNS).in("id", [REV1_ID, REV2_ID]),
    admin.from("bid_lines").select(LINE_COLUMNS).in("bid_id", [REV1_ID, REV2_ID]),
  ]);

  if (cardResult.error || !cardResult.data || itemsResult.error || bidsResult.error || linesResult.error) {
    return { ok: false, message: "The Oak Street demo could not be copied." };
  }

  const items = (itemsResult.data ?? []) as ItemRow[];
  const bids = (bidsResult.data ?? []) as BidCopy[];
  const lines = (linesResult.data ?? []) as LineCopy[];
  const sent = bids.find((bid) => bid.id === REV1_ID);
  const incoming = bids.find((bid) => bid.id === REV2_ID);
  if (!sent || !incoming) return { ok: false, message: "The Oak Street demo bids are missing." };

  const cardId = crypto.randomUUID();
  const sentId = crypto.randomUUID();
  const nextId = crypto.randomUUID();
  const shareSlug = crypto.randomUUID();
  const itemIds = new Map(items.map((item) => [item.id, crypto.randomUUID()]));
  const user = session.client;
  const ownerId = session.userId;

  const cardInsert = await user.from("rate_cards").insert({
    id: cardId,
    owner_id: ownerId,
    is_demo: false,
    trade_name: cardResult.data.trade_name,
    card_name: cardResult.data.card_name,
  });
  if (cardInsert.error) return { ok: false, message: "The rate card was not saved." };

  if (items.length > 0) {
    const itemInsert = await user.from("rate_card_items").insert(
      items.map((item) => ({
        id: itemIds.get(item.id),
        rate_card_id: cardId,
        task_name: item.task_name,
        unit_label: item.unit_label,
        unit_cost_cents: item.unit_cost_cents,
        unit_sell_cents: item.unit_sell_cents,
      })),
    );
    if (itemInsert.error) return { ok: false, message: "The rate card tasks were not saved." };
  }

  const bidInsert = await user.from("bids").insert([
    bidPayload(sent, { id: sentId, ownerId, cardId, previousId: null, shareSlug: null }),
    bidPayload(incoming, { id: nextId, ownerId, cardId, previousId: sentId, shareSlug }),
  ]);
  if (bidInsert.error) return { ok: false, message: "The copied bids were not saved." };

  const lineInsert = await user.from("bid_lines").insert(
    lines.map((line) => ({
      id: crypto.randomUUID(),
      bid_id: line.bid_id === REV1_ID ? sentId : nextId,
      line_key: line.line_key,
      description: line.description,
      quantity: line.quantity,
      unit_label: line.unit_label,
      change_kind: line.change_kind,
      sort_order: line.sort_order,
      rate_card_item_id: line.rate_card_item_id ? (itemIds.get(line.rate_card_item_id) ?? null) : null,
      match_method: line.match_method,
      unit_cost_cents: line.unit_cost_cents,
      unit_sell_cents: line.unit_sell_cents,
      line_cost_cents: line.line_cost_cents,
      line_sell_cents: line.line_sell_cents,
    })),
  );
  if (lineInsert.error) return { ok: false, message: "The copied scope lines were not saved." };

  return { ok: true, bidId: nextId };
}

function bidPayload(
  source: BidCopy,
  target: { id: string; ownerId: string; cardId: string; previousId: string | null; shareSlug: string | null },
) {
  return {
    id: target.id,
    owner_id: target.ownerId,
    rate_card_id: target.cardId,
    is_demo: false,
    project_name: source.project_name,
    client_name: source.client_name,
    revision: source.revision,
    previous_bid_id: target.previousId,
    status: source.status,
    share_slug: target.shareSlug,
    sell_total_cents: source.sell_total_cents,
    cost_total_cents: source.cost_total_cents,
  };
}
