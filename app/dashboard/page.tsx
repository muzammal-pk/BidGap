import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { saveRateCard } from "@/app/actions/account";
import { Alert, buttonClass, cardClass } from "@/app/components/design";
import { FirstRunGuide } from "@/app/dashboard/first-run";
import { accountName, loadAccountJobs } from "@/app/dashboard/load-jobs";
import { ProjectRow } from "@/app/dashboard/project-row";
import { formatCents } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Overview",
  description: "Quoted revenue, profit, and recent projects for the signed-in painter.",
};

export default async function DashboardPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");

  const { tips, error } = await loadAccountJobs(session.client);
  const priced = tips.filter((bid) => bid.sell_total_cents !== null && bid.cost_total_cents !== null && bid.sell_total_cents > 0);
  const revenue = priced.reduce((sum, bid) => sum + (bid.sell_total_cents ?? 0), 0);
  const profit = priced.reduce((sum, bid) => sum + ((bid.sell_total_cents ?? 0) - (bid.cost_total_cents ?? 0)), 0);
  const average =
    priced.length === 0
      ? null
      : priced.reduce((sum, bid) => sum + ((bid.sell_total_cents! - bid.cost_total_cents!) / bid.sell_total_cents!) * 100, 0) / priced.length;
  const active = tips.filter((bid) => bid.approval_status !== "approved" && (bid.status === "incoming" || bid.status === "priced")).length;
  const pending = tips.filter((bid) => bid.status === "priced" && bid.approval_status !== "approved").length;
  const displayName = accountName(session.name);
  const firstVisit = tips.length === 0 && !error;
  const recent = tips.slice(0, 4);

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {firstVisit ? (displayName ? `Welcome, ${displayName}` : "Welcome to BidGap") : displayName ? `Welcome back, ${displayName}` : "Welcome back"}
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            {firstVisit ? "Create an estimate, then share the quotation. Clients never see your cost." : "The latest revision of each project. Your profit stays on this account."}
          </p>
          {session.email ? <p className="mt-2 text-sm text-muted-foreground md:hidden">{session.email}</p> : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/dashboard/estimates/new" className={`${buttonClass()} w-fit`}>
            Create New Job
          </Link>
          {firstVisit ? (
            <Link href="/dashboard/rates" className={`${buttonClass("secondary")} w-fit`}>
              Set up rate card
            </Link>
          ) : null}
        </div>
      </section>

      {error ? (
        <Alert tone="error" title="Jobs did not load">
          The account could not be read ({error.code}). Totals are hidden until the list loads.
        </Alert>
      ) : firstVisit ? (
        <div className="flex flex-col gap-8">
          <FirstRunGuide />
          <CloneNote />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 xl:grid-cols-[minmax(0,1fr)_17.5rem]">
          <section>
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight">Recent projects</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">Latest revision of each project.</p>
              </div>
              <Link href="/dashboard/jobs" className="text-sm font-medium text-brand underline-offset-4 hover:underline">
                All jobs
              </Link>
            </div>
            <ul className={cardClass("overflow-hidden")}>
              {recent.map((bid) => (
                <ProjectRow key={bid.id} bid={bid} />
              ))}
            </ul>
          </section>
          <FinancePanel
            revenue={priced.length === 0 ? "—" : formatCents(revenue)}
            revenueNote={priced.length === 0 ? "No priced jobs yet" : "Latest revision of each priced job"}
            profit={priced.length === 0 ? "—" : formatCents(profit)}
            profitNote={average === null ? "No priced jobs yet" : `${average.toFixed(1)}% average margin`}
            active={String(active)}
            pending={String(pending)}
          />
        </div>
      )}
    </div>
  );
}

function FinancePanel({
  revenue,
  revenueNote,
  profit,
  profitNote,
  active,
  pending,
}: {
  revenue: string;
  revenueNote: string;
  profit: string;
  profitNote: string;
  active: string;
  pending: string;
}) {
  return (
    <aside aria-label="Account totals" className={cardClass("px-5 py-5")}>
      <h2 className="text-sm font-medium text-muted-foreground">Total quoted revenue</h2>
      <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{revenue}</p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{revenueNote}</p>
      <dl className="mt-5 flex flex-col gap-4 border-t border-border pt-5">
        <div>
          <dt className="text-sm text-muted-foreground">Protected net profit</dt>
          <dd className="mt-1 text-lg font-semibold text-success tabular-nums">{profit}</dd>
          <dd className="text-sm text-muted-foreground">{profitNote}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-sm text-muted-foreground">Active jobs</dt>
          <dd className="text-lg font-semibold tabular-nums">{active}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-sm text-muted-foreground">Pending quotations</dt>
          <dd className="text-lg font-semibold tabular-nums">{pending}</dd>
        </div>
      </dl>
    </aside>
  );
}

function CloneNote() {
  return (
    <div className="rounded-lg border border-border bg-muted/60 px-4 py-3">
      <p className="text-sm leading-6 text-muted-foreground">Optional: copy the Oak Street practice job onto this account. The shared demo on the home page stays as it is.</p>
      <form action={saveRateCard} className="mt-3">
        <button type="submit" className={buttonClass("secondary")}>
          Copy Oak Street practice job
        </button>
      </form>
    </div>
  );
}
