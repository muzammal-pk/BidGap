import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { ClipboardList, FilePlus2, GitBranch } from "lucide-react";
import { Alert, buttonClass, cardClass } from "@/app/components/design";
import { EstimateBrowser } from "@/app/dashboard/estimates/estimate-browser";
import { RevisionPanel } from "@/app/dashboard/job-creator";
import { loadAccountJobs } from "@/app/dashboard/load-jobs";
import { formatCents } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Estimates",
  description: "Start an original estimate or the next revision of a project.",
};

export default async function EstimatesPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");

  const { tips, bids, error } = await loadAccountJobs(session.client);
  const originals = bids.filter((bid) => !bid.previous_bid_id).length;
  const revisions = bids.filter((bid) => bid.previous_bid_id).length;
  const pricedTips = tips.filter((bid) => bid.sell_total_cents !== null && bid.sell_total_cents > 0);
  const quoted = pricedTips.reduce((sum, bid) => sum + (bid.sell_total_cents ?? 0), 0);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Estimates</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Estimates</h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            An original estimate starts a new project. A later revision copies the latest scope and its quoted prices.
          </p>
        </div>
        <Link href="/dashboard/estimates/new" className={`${buttonClass()} w-fit`}>
          <FilePlus2 aria-hidden="true" className="size-4" />
          Create Estimate
        </Link>
      </header>

      {error ? (
        <Alert tone="error" title="Jobs did not load">
          A later revision needs the project list ({error.code}).
        </Alert>
      ) : (
        <>
          <section aria-label="Estimate totals" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Metric icon={ClipboardList} label="Estimates" value={String(bids.length)} note={originals === 1 ? "1 original estimate" : `${originals} original estimates`} />
            <Metric icon={GitBranch} label="Revisions" value={String(revisions)} note={tips.length === 1 ? "1 current project" : `${tips.length} current projects`} />
            <article className={cardClass("relative overflow-hidden px-5 py-5")}>
              <div className="absolute inset-y-0 left-0 w-1 bg-success" aria-hidden="true" />
              <p className="text-sm font-medium text-muted-foreground">Quoted on current jobs</p>
              <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{pricedTips.length === 0 ? "—" : formatCents(quoted)}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {pricedTips.length === 0 ? "No priced jobs yet" : "Latest revision of each priced project"}
              </p>
            </article>
          </section>

          {bids.length === 0 ? (
            <section className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-10">
              <h2 className="text-lg font-semibold">No estimates yet</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Create an original estimate to start a project. Later revisions will appear here after the first estimate is saved.</p>
              <Link href="/dashboard/estimates/new" className={`${buttonClass()} mt-5`}>
                Create Estimate
              </Link>
            </section>
          ) : (
            <EstimateBrowser estimates={bids} />
          )}

          <RevisionPanel tips={tips.map((bid) => ({ id: bid.id, label: `${bid.project_name} · revision ${bid.revision}` }))} />
        </>
      )}
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof ClipboardList;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <article className={cardClass("px-5 py-5")}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className="inline-flex size-9 items-center justify-center rounded-xl bg-muted text-brand">
          <Icon aria-hidden="true" className="size-4" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{note}</p>
    </article>
  );
}
