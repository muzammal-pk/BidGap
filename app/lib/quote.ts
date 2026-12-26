import { connection } from "next/server";
import { anonClient } from "@/app/lib/anon";

export const SAMPLE_QUOTE_SLUG = "oak-street-rev-2";

export type QuoteLine = {
  line_id: string;
  description: string;
  quantity: number | string;
  unit_label: string;
  unit_sell_cents: number | null;
  line_sell_cents: number | null;
  sort_order: number;
};

export type QuoteBid = {
  project_name: string;
  client_name: string;
  revision: number;
  status: string;
  sell_total_cents: number | null;
  approval_status: string;
  approver_name: string | null;
  approved_at: string | null;
  lines: QuoteLine[];
};

export type QuoteLoad =
  | { kind: "empty" }
  | { kind: "unavailable"; message: string }
  | { kind: "missing"; slug: string }
  | { kind: "failed"; slug: string; message: string }
  | { kind: "ok"; slug: string; bidId: string; bid: QuoteBid };

type ViewRow = QuoteLine & {
  bid_id: string;
  project_name: string;
  client_name: string;
  revision: number;
  status: string;
  sell_total_cents: number | null;
  approval_status: string;
  approver_name: string | null;
  approved_at: string | null;
};

const VIEW_COLUMNS =
  "bid_id,project_name,client_name,revision,status,sell_total_cents,approval_status,approver_name,approved_at,line_id,description,quantity,unit_label,unit_sell_cents,line_sell_cents,sort_order";

export function painterWorkspaceHref(result: QuoteLoad): string {
  if (result.kind !== "ok") return "/demo";
  if (result.slug === SAMPLE_QUOTE_SLUG) return "/demo";
  return `/b/${result.bidId}`;
}

export function normalizeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

export async function loadQuote(rawSlug: string): Promise<QuoteLoad> {
  await connection();
  const slug = normalizeSlug(rawSlug);
  if (!slug) return { kind: "empty" };

  if (!process.env.AMPLIFY_BACKEND_URL || !process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY) {
    return {
      kind: "unavailable",
      message: "AMPLIFY_BACKEND_URL is not set. Start the app with aws amplifygen3 local run.",
    };
  }

  const result = await anonClient()
    .from("gc_bid_view")
    .select(VIEW_COLUMNS)
    .eq("share_slug", slug)
    .order("sort_order", { ascending: true });

  if (result.error) {
    return { kind: "failed", slug, message: `The quote did not load (${result.error.code}).` };
  }

  const rows = (result.data ?? []) as ViewRow[];
  if (rows.length === 0) return { kind: "missing", slug };

  const [first] = rows;
  return {
    kind: "ok",
    slug,
    bidId: first.bid_id,
    bid: {
      project_name: first.project_name,
      client_name: first.client_name,
      revision: first.revision,
      status: first.status,
      sell_total_cents: first.sell_total_cents,
      approval_status: first.approval_status,
      approver_name: first.approver_name,
      approved_at: first.approved_at,
      lines: rows
        .map((row) => ({
          line_id: row.line_id,
          description: row.description,
          quantity: row.quantity,
          unit_label: row.unit_label,
          unit_sell_cents: row.unit_sell_cents,
          line_sell_cents: row.line_sell_cents,
          sort_order: row.sort_order,
        }))
        .sort((a, b) => a.sort_order - b.sort_order),
    },
  };
}
