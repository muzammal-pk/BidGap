import type { readSession } from "@/app/lib/session";

export type JobRow = {
  id: string;
  project_name: string;
  client_name: string;
  revision: number;
  status: string;
  sell_total_cents: number | null;
  cost_total_cents: number | null;
  previous_bid_id: string | null;
  share_slug: string | null;
  approval_status: string | null;
  created_at: string | null;
};

type AccountClient = NonNullable<Awaited<ReturnType<typeof readSession>>>["client"];

export async function loadAccountJobs(client: AccountClient) {
  const result = await client
    .from("bids")
    .select("id,project_name,client_name,revision,status,sell_total_cents,cost_total_cents,previous_bid_id,share_slug,approval_status,created_at")
    .order("created_at", { ascending: false });
  const bids = (result.data ?? []) as JobRow[];
  const pointed = new Set(bids.map((bid) => bid.previous_bid_id).filter(Boolean));
  const tips = bids.filter((bid) => !pointed.has(bid.id));
  return { tips, bids, error: result.error };
}

export function accountName(name: string | null) {
  const trimmed = name?.trim() ?? "";
  if (!trimmed || /^(admin|user|authenticated|account|test)$/i.test(trimmed)) return null;
  return trimmed;
}

export function revisionLabel(bid: JobRow) {
  return bid.previous_bid_id ? `Revision ${bid.revision}` : "Original estimate";
}

export function formatCreated(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}

export function statusMarks(bid: JobRow): Array<{ tone: "draft" | "pending" | "priced" | "approved"; label: string }> {
  if (bid.approval_status === "approved") return [{ tone: "approved", label: "Approved" }];
  if (bid.status === "priced") return [{ tone: "priced", label: "Priced" }, { tone: "pending", label: "Pending" }];
  if (bid.status === "sent") return [{ tone: "priced", label: "Priced" }];
  return [{ tone: "draft", label: "Draft" }];
}

export function jobMatchesStatus(bid: JobRow, status: string) {
  if (status === "approved") return bid.approval_status === "approved";
  if (status === "pending") return bid.status === "priced" && bid.approval_status !== "approved";
  if (status === "priced") return bid.status === "priced" || bid.status === "sent";
  if (status === "draft") return bid.approval_status !== "approved" && bid.status !== "priced" && bid.status !== "sent";
  return true;
}
