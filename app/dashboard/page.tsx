import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Briefcase,
  ClipboardList,
  Clock3,
  FilePlus2,
  Paintbrush,
  ScanSearch,
  TrendingUp,
} from "lucide-react";
import { saveRateCard } from "@/app/actions/account";
import { Alert, Badge, buttonClass, cardClass } from "@/app/components/design";
import { FirstRunGuide } from "@/app/dashboard/first-run";
import {
  accountName,
  formatCreated,
  loadAccountJobs,
  revisionLabel,
  statusMarks,
  type JobRow,
} from "@/app/dashboard/load-jobs";
import { formatCents, marginPercent } from "@/app/lib/money";
import { visibleAccountEmail } from "@/app/lib/guest-account";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Overview",
  description: "Quoted revenue, profit, and recent projects for the signed-in painter.",
};

export default async function DashboardPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");

  const { tips, bids, error } = await loadAccountJobs(session.client);
  const priced = tips.filter((bid) => bid.sell_total_cents !== null && bid.cost_total_cents !== null && bid.sell_total_cents > 0);
  const revenue = priced.reduce((sum, bid) => sum + (bid.sell_total_cents ?? 0), 0);
  const profit = priced.reduce((sum, bid) => sum + ((bid.sell_total_cents ?? 0) - (bid.cost_total_cents ?? 0)), 0);
  const average =
    priced.length === 0
      ? null
      : priced.reduce((sum, bid) => sum + ((bid.sell_total_cents! - bid.cost_total_cents!) / bid.sell_total_cents!) * 100, 0) / priced.length;
  const active = tips.filter((bid) => bid.approval_status !== "approved" && (bid.status === "incoming" || bid.status === "priced")).length;
  const pendingQuotes = tips.filter((bid) => bid.status === "priced" && bid.approval_status !== "approved").length;
  const pendingRevisions = tips.filter((bid) => bid.previous_bid_id && bid.approval_status !== "approved").length;
  const displayName = accountName(session.name);
  const firstVisit = tips.length === 0 && !error;
  const recent = tips.slice(0, 6);
  const history = bids.slice(0, 8);
  const actions = pendingActions(tips);
  const oakStreetDraft = tips.find(
    (bid) =>
      bid.project_name === "Oak Street" &&
      bid.revision === 2 &&
      bid.sell_total_cents === null &&
      bid.status !== "priced" &&
      bid.status !== "sent",
  );
  const needsPricing = tips.length > 0 && priced.length === 0;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Overview</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-[2.15rem]">
            {firstVisit ? (displayName ? `Welcome, ${displayName}` : "Welcome to BidGap") : displayName ? `Welcome back, ${displayName}` : "Welcome back"}
          </h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            {firstVisit
              ? "Create a job, or load the sample revision. Clients never see your cost."
              : "Latest revision of each project, with quoted revenue and protected profit on this account."}
          </p>
          {visibleAccountEmail(session.email) ? (
            <p className="mt-2 text-sm text-muted-foreground md:hidden">{visibleAccountEmail(session.email)}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          {firstVisit ? (
            <form action={saveRateCard}>
              <button type="submit" className={`${buttonClass("secondary")} w-fit`}>
                Load sample job
              </button>
            </form>
          ) : (
            <Link href="/dashboard/jobs" className={`${buttonClass("secondary")} w-fit`}>
              View all jobs
            </Link>
          )}
        </div>
      </section>

      {error ? (
        <Alert tone="error" title="Jobs did not load">
          The account could not be read ({error.code}). Totals are hidden until the list loads.
        </Alert>
      ) : (
        <>
          {oakStreetDraft ? (
            <section className="rounded-2xl border border-border bg-muted/50 px-5 py-4">
              <p className="text-sm font-semibold text-foreground">Sample revision is ready. Price the gap.</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">Open the sample job and price only the changed lines. The shared sample stays as it is.</p>
              <Link href={`/b/${oakStreetDraft.id}`} className={`${buttonClass()} mt-3 w-fit`}>
                Open sample and price the gap
              </Link>
            </section>
          ) : null}
          <section aria-label="Account totals" className="flex flex-col gap-4">
            <article className={cardClass("relative overflow-hidden px-5 py-5 sm:px-6")}>
              <div className="absolute inset-y-0 left-0 w-1 bg-success" aria-hidden="true" />
              <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex size-9 items-center justify-center rounded-xl bg-success-bg text-success">
                      <TrendingUp aria-hidden="true" className="size-4" />
                    </span>
                    <p className="text-sm font-medium text-muted-foreground">Financial performance</p>
                  </div>
                  <p className="mt-3 text-4xl font-semibold tracking-tight tabular-nums">
                    {priced.length === 0 ? (needsPricing ? "Needs pricing" : "No jobs yet") : formatCents(revenue)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {needsPricing
                      ? "This job needs to be priced"
                      : priced.length === 0
                        ? "Quoted revenue appears after the first job is priced"
                        : "Quoted revenue from the latest revision of each priced job"}
                  </p>
                </div>
                <dl className="grid grid-cols-2 gap-6 sm:grid-cols-3 sm:min-w-[28rem]">
                  <div>
                    <dt className="text-sm text-muted-foreground">Protected net profit</dt>
                    <dd className="mt-1 text-2xl font-semibold text-success tabular-nums">
                      {priced.length === 0 ? (needsPricing ? "Needs pricing" : "No jobs yet") : formatCents(profit)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Average margin</dt>
                    <dd className="mt-1 text-2xl font-semibold tabular-nums">
                      {average === null ? (needsPricing ? "Needs pricing" : "No jobs yet") : `${average.toFixed(1)}%`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm text-muted-foreground">Pending quotations</dt>
                    <dd className="mt-1 text-2xl font-semibold tabular-nums">{pendingQuotes}</dd>
                  </div>
                </dl>
              </div>
            </article>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <KpiCard
                icon={Briefcase}
                label="Active jobs"
                value={String(active)}
                note="Incoming or priced, not yet approved"
              />
              <KpiCard
                icon={Clock3}
                label="Pending revisions"
                value={String(pendingRevisions)}
                note="Later revisions still waiting on a decision"
              />
              <KpiCard
                icon={ClipboardList}
                label="Estimates"
                value={String(bids.length)}
                note={tips.length === 1 ? "1 project on this account" : `${tips.length} projects on this account`}
              />
            </div>
          </section>

          {firstVisit ? (
            <div className="flex flex-col gap-6">
              <EmptyPanel
                title="No projects yet"
                body="Use Create New Job in the top bar, or load the sample job. Quoted prices and profit will appear here after the first job is priced."
              />
              <FirstRunGuide />
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              <section>
                <div className="mb-4 flex items-end justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight">Recent projects</h2>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">Latest revision of each project.</p>
                  </div>
                  <Link href="/dashboard/jobs" className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline">
                    All jobs
                  </Link>
                </div>
                <ProjectTable jobs={recent} />
              </section>

              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                <section className={cardClass("px-5 py-5")}>
                  <h2 className="text-lg font-semibold tracking-tight">Pending actions</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">Work that still needs a contractor decision.</p>
                  {actions.length === 0 ? (
                    <p className="mt-5 rounded-xl bg-muted/70 px-4 py-4 text-sm leading-6 text-muted-foreground">
                      Nothing is waiting. Approved quotations stay on the job record.
                    </p>
                  ) : (
                    <ul className="mt-4 flex flex-col gap-3">
                      {actions.map((action) => (
                        <li key={action.bid.id} className="rounded-xl border border-border/80 bg-canvas/70 px-3.5 py-3">
                          <p className="text-sm font-semibold text-foreground">{action.title}</p>
                          <p className="mt-1 text-sm leading-6 text-muted-foreground">{action.detail}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <Link href={`/b/${action.bid.id}`} className={buttonClass("secondary")}>
                              Open job
                            </Link>
                            {action.bid.share_slug ? (
                              <Link href={`/quote/${action.bid.share_slug}`} className={buttonClass("ghost")}>
                                Client link
                              </Link>
                            ) : null}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section>
                  <h2 className="text-lg font-semibold tracking-tight">Quick actions</h2>
                  <div className="mt-3 grid grid-cols-1 gap-2">
                    <QuickAction href="/dashboard/estimates/new" icon={FilePlus2} label="Create estimate" note="Start a new project or revision" />
                    <QuickAction href="/dashboard/rates" icon={Paintbrush} label="Rate card" note="Private cost and selling rates" />
                    <QuickAction href="/dashboard/intelligence" icon={ScanSearch} label="Scope review" note="Review a general contractor revision" />
                  </div>
                </section>
              </div>
            </div>
          )}

          {!firstVisit ? (
            <section>
              <div className="mb-4">
                <h2 className="text-lg font-semibold tracking-tight">Recent revision history</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">Every saved estimate on this account, newest first.</p>
              </div>
              {history.length === 0 ? (
                <EmptyPanel title="No revision history" body="Saved estimates will appear here after the first project is created." />
              ) : (
                <ol className="overflow-hidden rounded-2xl border border-border/90 bg-card">
                  {history.map((bid, index) => (
                    <li key={bid.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-4 border-b border-border px-5 py-4 last:border-0">
                      <span className="mt-1.5 size-2.5 rounded-full bg-brand" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">{bid.project_name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {revisionLabel(bid)} · {bid.client_name} · {formatCreated(bid.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <p className="text-sm font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</p>
                        <Link href={`/b/${bid.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-brand underline-offset-4 hover:underline">
                          View
                          <ArrowUpRight aria-hidden="true" className="size-3.5" />
                        </Link>
                      </div>
                      {index === history.length - 1 ? null : <span className="sr-only">Next revision</span>}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}

          {firstVisit ? (
            <section>
              <h2 className="text-lg font-semibold tracking-tight">Quick actions</h2>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <QuickAction href="/dashboard/estimates/new" icon={FilePlus2} label="Create estimate" note="Start the first project" />
                <QuickAction href="/dashboard/rates" icon={Paintbrush} label="Rate card" note="Set private cost and selling rates" />
                <QuickAction href="/dashboard/intelligence" icon={ScanSearch} label="Scope review" note="Review a later revision" />
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof Briefcase;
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

function ProjectTable({ jobs }: { jobs: JobRow[] }) {
  return (
    <div className={cardClass("overflow-hidden")}>
      <div className="hidden grid-cols-[minmax(0,1.6fr)_8.5rem_8.5rem_10rem_auto] gap-4 border-b border-border bg-muted/50 px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase xl:grid">
        <span>Project</span>
        <span>Status</span>
        <span>Quoted</span>
        <span>Profit</span>
        <span className="text-right">Actions</span>
      </div>
      <ul>
        {jobs.map((bid) => {
          const marks = statusMarks(bid);
          const profitReady = bid.sell_total_cents !== null && bid.cost_total_cents !== null && bid.sell_total_cents > 0;
          return (
            <li key={bid.id} className="grid grid-cols-1 gap-4 border-b border-border px-5 py-4 last:border-0 xl:grid-cols-[minmax(0,1.6fr)_8.5rem_8.5rem_10rem_auto] xl:items-center">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{bid.project_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {bid.client_name} · {revisionLabel(bid)} · {formatCreated(bid.created_at)}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {marks.map((mark) => (
                  <Badge key={mark.tone} tone={mark.tone}>
                    {mark.label}
                  </Badge>
                ))}
              </div>
              <p className="text-sm font-semibold tabular-nums">
                <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:hidden">Quoted</span>
                {formatCents(bid.sell_total_cents)}
              </p>
              <p className="text-sm">
                <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:hidden">Profit</span>
                {profitReady ? (
                  <span className="inline-flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold text-success tabular-nums">{formatCents(bid.sell_total_cents! - bid.cost_total_cents!)}</span>
                    <span className="text-xs text-muted-foreground">{marginPercent(bid.cost_total_cents!, bid.sell_total_cents!)}</span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </p>
              <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                <Link href={`/b/${bid.id}`} className={buttonClass("secondary")}>
                  View
                </Link>
                {bid.share_slug ? (
                  <Link href={`/quote/${bid.share_slug}`} className={buttonClass("ghost")}>
                    Client link
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  note,
}: {
  href: string;
  icon: typeof FilePlus2;
  label: string;
  note: string;
}) {
  return (
    <Link
      href={href}
      className="flex min-h-14 items-center gap-3 rounded-2xl border border-border/90 bg-card px-4 py-3 transition-colors duration-200 hover:border-brand/30 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-brand">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        <span className="block truncate text-sm text-muted-foreground">{note}</span>
      </span>
    </Link>
  );
}

function EmptyPanel({
  title,
  body,
  actionHref,
  actionLabel,
}: {
  title: string;
  body: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <section className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-10">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{body}</p>
      {actionHref && actionLabel ? (
        <Link href={actionHref} className={`${buttonClass()} mt-5`}>
          {actionLabel}
        </Link>
      ) : null}
    </section>
  );
}

function pendingActions(tips: JobRow[]) {
  return tips
    .filter((bid) => bid.approval_status !== "approved")
    .slice(0, 4)
    .map((bid) => {
      if (bid.status !== "priced" && bid.status !== "sent") {
        return { bid, title: `Finish pricing ${bid.project_name}`, detail: "This estimate is still a draft. Unpriced lines stay off the quotation total." };
      }
      if (bid.previous_bid_id) {
        return { bid, title: `Review ${bid.project_name}`, detail: `${revisionLabel(bid)} is waiting. Quoted price ${formatCents(bid.sell_total_cents)}.` };
      }
      return { bid, title: `Quotation pending for ${bid.project_name}`, detail: "The client has not approved this quotation yet." };
    });
}
