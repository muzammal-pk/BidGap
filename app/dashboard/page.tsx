import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { saveRateCard } from "@/app/actions/account";
import { AppShell } from "@/app/components/app-shell";
import { bento, pageFrame, press, stack, studioCard } from "@/app/components/ui";
import { JobCreator } from "@/app/dashboard/job-creator";
import { formatCents } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — My jobs",
  description: "Saved BidGap jobs, quoted revenue, and profit margin for the signed-in painter.",
};

type JobRow = {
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
};

export default async function DashboardPage() {
  await connection();
  const session = await readSession();
  if (!session) {
    return (
      <AppShell active="jobs" signedIn={false}>
        <main className={`${pageFrame} ${stack}`}>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">My jobs</h1>
          <p className="text-sm">Sign in to see the jobs saved on your account.</p>
          <Link href="/sign-in?next=dashboard" className={`${press} inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-on-primary`}>
            Sign in
          </Link>
          <CloneBanner signedIn={false} />
        </main>
      </AppShell>
    );
  }

  const cards = await session.client.from("rate_cards").select("id").limit(1);
  const hasRateCard = (cards.data ?? []).length > 0;

  const result = await session.client
    .from("bids")
    .select("id,project_name,client_name,revision,status,sell_total_cents,cost_total_cents,previous_bid_id,share_slug,approval_status")
    .order("revision", { ascending: false });
  const bids = (result.data ?? []) as JobRow[];
  const pointed = new Set(bids.map((bid) => bid.previous_bid_id).filter(Boolean));
  const tips = bids.filter((bid) => !pointed.has(bid.id));
  const priced = tips.filter((bid) => bid.sell_total_cents !== null && bid.cost_total_cents !== null && bid.sell_total_cents > 0);
  const revenue = priced.reduce((sum, bid) => sum + (bid.sell_total_cents ?? 0), 0);
  const profit = priced.reduce((sum, bid) => sum + ((bid.sell_total_cents ?? 0) - (bid.cost_total_cents ?? 0)), 0);
  const average =
    priced.length === 0
      ? null
      : priced.reduce((sum, bid) => sum + ((bid.sell_total_cents! - bid.cost_total_cents!) / bid.sell_total_cents!) * 100, 0) /
        priced.length;
  const active = tips.filter((bid) => bid.status === "incoming" || bid.status === "priced").length;

  return (
    <AppShell active="jobs" signedIn>
      <main className={`${pageFrame} ${stack}`}>
        <div>
          <p className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">My jobs</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Contractor command center</h1>
          <p className="text-sm font-semibold text-slate-800">Saved jobs, quoted revenue, and the next revision.</p>
        </div>
        {result.error ? <p className="text-sm">Jobs did not load ({result.error.code}).</p> : null}
        <section aria-label="Account totals" className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Metric title="Total quoted revenue" value={formatCents(revenue)} note="Priced jobs on this account" mark="revenue" />
          <Metric
            title="Protected net profit & margin"
            value={priced.length === 0 ? "—" : formatCents(profit)}
            note={average === null ? "No priced jobs yet" : `${average.toFixed(1)}% average margin`}
            mark="profit"
          />
          <Metric title="Active change orders" value={String(active)} note="Incoming or priced revisions" mark="orders" />
        </section>
        {tips.length === 0 ? <CloneBanner signedIn /> : null}
        <div className={bento}>
          <section className="flex flex-col gap-3 lg:col-span-8">
            <h2 className="text-sm font-semibold">Saved jobs</h2>
            {tips.length === 0 ? (
              <p className={`${studioCard} p-4 text-sm`}>No saved jobs yet. Create an estimate beside this list. You can start without a finished rate card.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {tips.map((bid) => (
                  <JobCard key={bid.id} bid={bid} />
                ))}
              </ul>
            )}
          </section>
          <div className="lg:col-span-4 lg:sticky lg:top-20 lg:self-start">
            <JobCreator
              hasRateCard={hasRateCard}
              tips={tips.map((bid) => ({ id: bid.id, label: `${bid.project_name} · revision ${bid.revision}` }))}
            />
          </div>
        </div>
      </main>
    </AppShell>
  );
}

function CloneBanner({ signedIn }: { signedIn: boolean }) {
  return (
    <section className={`${studioCard} flex flex-wrap items-center justify-between gap-3 p-4`}>
      <div>
        <h2 className="text-sm font-semibold">Clone Oak Street demo into my account</h2>
        <p className="text-[13px] text-muted-foreground">Copies Riley’s rate card and the priced revision onto your user. The public demo stays shared.</p>
      </div>
      {signedIn ? (
        <form action={saveRateCard}>
          <button type="submit" className={`${press} inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-semibold text-on-accent`}>
            Clone Oak Street Demo into My Account
          </button>
        </form>
      ) : (
        <Link href="/sign-in?next=clone" className={`${press} inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-semibold text-on-accent`}>
          Clone Oak Street Demo into My Account
        </Link>
      )}
    </section>
  );
}

function Metric({ title, value, note, mark }: { title: string; value: string; note: string; mark: "revenue" | "profit" | "orders" }) {
  const tone =
    mark === "revenue"
      ? "border-blue-200 bg-blue-50/60"
      : mark === "profit"
        ? "border-emerald-200 bg-emerald-50/60"
        : "border-amber-200 bg-amber-50/50";
  return (
    <article className={`rounded-lg border px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.06)] ${tone}`}>
      <h2 className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">{title}</h2>
      <p className="mt-1 font-mono text-3xl font-extrabold tracking-tight text-slate-900">{value}</p>
      <p className="mt-2 text-sm font-semibold text-slate-800">{note}</p>
    </article>
  );
}

function JobCard({ bid }: { bid: JobRow }) {
  const margin =
    bid.sell_total_cents && bid.cost_total_cents !== null && bid.sell_total_cents > 0
      ? ((bid.sell_total_cents - bid.cost_total_cents) / bid.sell_total_cents) * 100
      : null;
  const badge = statusBadge(bid);
  const workspace = `/b/${bid.id}`;

  return (
    <li className={`${studioCard} p-4`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">
            {bid.project_name} · {bid.previous_bid_id ? `revision ${bid.revision}` : "original estimate"}
          </p>
          <p className="text-[13px] text-muted-foreground">{bid.client_name}</p>
        </div>
        <span className={`inline-flex h-6 items-center rounded-full px-2 text-[12px] font-semibold tracking-wide ${badge.className}`}>{badge.label}</span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="font-mono text-2xl font-extrabold tracking-tight text-slate-900">{formatCents(bid.sell_total_cents)}</p>
        <p className="font-mono text-sm font-bold text-emerald-700">{margin === null ? "—" : `${margin.toFixed(1)}% margin`}</p>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <span className="block h-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, margin ?? 0))}%` }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[13px] font-semibold">
        {workspace ? (
          <Link href={workspace} className="text-primary underline-offset-4 hover:underline">
            Workspace
          </Link>
        ) : null}
        {bid.share_slug ? (
          <Link href={`/quote/${bid.share_slug}`} className="text-primary underline-offset-4 hover:underline">
            GC client link
          </Link>
        ) : null}
      </div>
    </li>
  );
}

function statusBadge(bid: JobRow): { label: string; className: string } {
  if (bid.approval_status === "approved") {
    return { label: "GC APPROVED", className: "bg-badge-added-bg text-badge-added-fg" };
  }
  if (bid.status === "priced") {
    return { label: "PRICED", className: "bg-primary/10 text-primary" };
  }
  if (bid.status === "incoming") {
    return { label: "INCOMING", className: "bg-badge-changed-bg text-badge-changed-fg" };
  }
  return { label: bid.status.toUpperCase(), className: "bg-muted text-foreground" };
}
