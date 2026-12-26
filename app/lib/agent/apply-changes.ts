import type { JobSession } from "@/app/lib/owned-job";
import { loadOwnedJob } from "@/app/lib/owned-job";
import type { LineRow, RateItem } from "@/app/lib/oak-street";

const UNITS = new Set(["sqft", "lnft", "each"]);
const WRITABLE = new Set(["added", "removed", "quantity"]);
const BID_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type ConfirmedChange = {
  changeType: string;
  matchedLineKey: string | null;
  description: string;
  quantity: number | null;
  unit: string | null;
};

export type ApplyFailure = {
  ok: false;
  message: string;
};

export type ApplySuccess = {
  ok: true;
  bidId: string;
  written: number;
};

type StoredLine = LineRow & { rate_card_item_id?: string | null };

const SNAPSHOT_COLUMNS =
  "id,bid_id,line_key,description,quantity,unit_label,change_kind,sort_order,match_method,unit_sell_cents,line_sell_cents,unit_cost_cents,line_cost_cents,rate_card_item_id";

export async function applyConfirmedChanges(
  session: JobSession,
  bidId: string,
  changes: ConfirmedChange[],
): Promise<ApplySuccess | ApplyFailure> {
  if (!BID_ID.test(bidId)) {
    return { ok: false, message: "That job reference is not valid." };
  }

  const loaded = await loadOwnedJob(session, bidId);
  if (!loaded.ok) {
    return { ok: false, message: "This saved bid is not on your account." };
  }
  if (loaded.data.revision2.is_demo) {
    return { ok: false, message: "The shared demo cannot be changed from scope review." };
  }

  const planned = planWrites(changes, loaded.data.lines2, loaded.data.rateItems);
  if (planned.length === 0) {
    return { ok: false, message: "No confirmed changes are ready to apply." };
  }

  const snapshot = await readSnapshot(session, bidId);
  if (!snapshot.ok) return snapshot;

  try {
    await writeChanges(session, loaded.data.revision2.id, loaded.data.revision2.previous_bid_id, loaded.data.lines1, planned);
    await refreshBidTotals(session, bidId);
    return { ok: true, bidId, written: planned.length };
  } catch {
    await restoreSnapshot(session, bidId, snapshot);
    return { ok: false, message: "The confirmed changes could not be saved. The job was left unchanged." };
  }
}

export function parseConfirmedChanges(raw: string): ConfirmedChange[] | null {
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value) || value.length > 40) return null;
    const changes: ConfirmedChange[] = [];
    for (const item of value) {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      if (typeof row.changeType !== "string") return null;
      changes.push({
        changeType: row.changeType,
        matchedLineKey: typeof row.matchedLineKey === "string" ? row.matchedLineKey : null,
        description: typeof row.description === "string" ? row.description.replace(/\s+/g, " ").trim() : "",
        quantity: typeof row.quantity === "number" && Number.isFinite(row.quantity) ? row.quantity : null,
        unit: typeof row.unit === "string" ? row.unit : null,
      });
    }
    return changes;
  } catch {
    return null;
  }
}

function planWrites(changes: ConfirmedChange[], lines: LineRow[], rates: RateItem[]): ConfirmedChange[] {
  const byKey = new Map(lines.map((line) => [line.line_key, line]));
  const rateUnits = new Set(rates.map((rate) => rate.unit_label));
  const planned: ConfirmedChange[] = [];
  const usedKeys = new Set<string>();

  for (const change of changes) {
    if (!WRITABLE.has(change.changeType)) continue;
    if (change.quantity === null || change.quantity <= 0 || change.quantity > 100000) continue;
    if (!change.unit || !UNITS.has(change.unit)) continue;

    if (change.changeType === "added") {
      if (change.description.length < 2 || change.description.length > 160) continue;
      if (!rateUnits.has(change.unit)) continue;
      planned.push(change);
      continue;
    }

    if (!change.matchedLineKey || usedKeys.has(change.matchedLineKey)) continue;
    const line = byKey.get(change.matchedLineKey);
    if (!line || line.unit_label !== change.unit) continue;
    usedKeys.add(change.matchedLineKey);
    planned.push(change);
  }

  return planned;
}

async function writeChanges(
  session: JobSession,
  bidId: string,
  previousBidId: string | null,
  previousLines: LineRow[],
  planned: ConfirmedChange[],
): Promise<void> {
  const current = await session.client
    .from("bid_lines")
    .select("line_key,sort_order")
    .eq("bid_id", bidId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (current.error) throw new Error("read");
  let sort = Number((current.data as { sort_order?: number } | null)?.sort_order ?? 0);
  const previousByKey = new Map(previousLines.map((line) => [line.line_key, line]));

  for (const change of planned) {
    if (change.changeType === "removed" && change.matchedLineKey) {
      const removed = await session.client.from("bid_lines").delete().eq("bid_id", bidId).eq("line_key", change.matchedLineKey);
      if (removed.error) throw new Error("remove");
      continue;
    }

    if (change.changeType === "quantity" && change.matchedLineKey && change.quantity !== null) {
      const previous = previousByKey.get(change.matchedLineKey);
      const changeKind =
        previousBidId && previous && Number(previous.quantity) === change.quantity && previous.unit_label === change.unit
          ? "unchanged"
          : previousBidId
            ? "quantity_changed"
            : "original";
      const updated = await session.client
        .from("bid_lines")
        .update({
          quantity: change.quantity,
          change_kind: changeKind,
          unit_cost_cents: null,
          unit_sell_cents: null,
          line_cost_cents: null,
          line_sell_cents: null,
          match_method: null,
          rate_card_item_id: null,
        })
        .eq("bid_id", bidId)
        .eq("line_key", change.matchedLineKey);
      if (updated.error) throw new Error("quantity");
      continue;
    }

    if (change.changeType === "added" && change.quantity !== null && change.unit) {
      sort += 1;
      const inserted = await session.client.from("bid_lines").insert({
        id: crypto.randomUUID(),
        bid_id: bidId,
        line_key: `custom-${crypto.randomUUID().slice(0, 8)}`,
        description: change.description,
        quantity: change.quantity,
        unit_label: change.unit,
        change_kind: previousBidId ? "added" : "original",
        sort_order: sort,
      });
      if (inserted.error) throw new Error("add");
    }
  }
}

async function refreshBidTotals(session: JobSession, bidId: string): Promise<void> {
  const loaded = await session.client.from("bid_lines").select("line_cost_cents,line_sell_cents").eq("bid_id", bidId);
  if (loaded.error) throw new Error("totals");
  const lines = (loaded.data ?? []) as Array<{ line_cost_cents: number | null; line_sell_cents: number | null }>;
  const complete = lines.length > 0 && lines.every((line) => line.line_cost_cents !== null && line.line_sell_cents !== null);
  const patch = {
    cost_total_cents: complete ? lines.reduce((sum, line) => sum + (line.line_cost_cents ?? 0), 0) : null,
    sell_total_cents: complete ? lines.reduce((sum, line) => sum + (line.line_sell_cents ?? 0), 0) : null,
    status: complete ? "priced" : "incoming",
  };
  const saved = await session.client.from("bids").update(patch).eq("id", bidId);
  if (saved.error) throw new Error("bid");
}

async function readSnapshot(
  session: JobSession,
  bidId: string,
): Promise<
  | { ok: true; lines: StoredLine[]; status: string; sell: number | null; cost: number | null }
  | ApplyFailure
> {
  const [linesResult, bidResult] = await Promise.all([
    session.client.from("bid_lines").select(SNAPSHOT_COLUMNS).eq("bid_id", bidId),
    session.client.from("bids").select("status,sell_total_cents,cost_total_cents,is_demo").eq("id", bidId).maybeSingle(),
  ]);
  const bid = bidResult.data as { status?: string; sell_total_cents?: number | null; cost_total_cents?: number | null; is_demo?: boolean } | null;
  if (linesResult.error || bidResult.error || !bid || bid.is_demo) {
    return { ok: false, message: "The job could not be read before applying changes." };
  }
  return {
    ok: true,
    lines: (linesResult.data ?? []) as StoredLine[],
    status: bid.status ?? "incoming",
    sell: bid.sell_total_cents ?? null,
    cost: bid.cost_total_cents ?? null,
  };
}

async function restoreSnapshot(
  session: JobSession,
  bidId: string,
  snapshot: { lines: StoredLine[]; status: string; sell: number | null; cost: number | null },
): Promise<void> {
  await session.client.from("bid_lines").delete().eq("bid_id", bidId);
  if (snapshot.lines.length > 0) {
    await session.client.from("bid_lines").insert(
      snapshot.lines.map((line) => ({
        id: line.id,
        bid_id: bidId,
        line_key: line.line_key,
        description: line.description,
        quantity: line.quantity,
        unit_label: line.unit_label,
        change_kind: line.change_kind,
        sort_order: line.sort_order,
        match_method: line.match_method,
        unit_sell_cents: line.unit_sell_cents,
        line_sell_cents: line.line_sell_cents,
        unit_cost_cents: line.unit_cost_cents,
        line_cost_cents: line.line_cost_cents,
        rate_card_item_id: line.rate_card_item_id ?? null,
      })),
    );
  }
  await session.client
    .from("bids")
    .update({ status: snapshot.status, sell_total_cents: snapshot.sell, cost_total_cents: snapshot.cost })
    .eq("id", bidId);
}
