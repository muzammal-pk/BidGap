import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FilePlus2, ScanSearch } from "lucide-react";
import { Alert, Badge, buttonClass, cardClass } from "@/app/components/design";
import { formatCreated, loadAccountJobs, revisionLabel, statusMarks, type JobRow } from "@/app/dashboard/load-jobs";
import { formatCents } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Scope review",
  description: "Review a GC scope-change note against a saved job. Prices come from the saved rate card. No live model is called.",
};

export default async function IntelligenceIndexPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");
  const { tips, error } = await loadAccountJobs(session.client);
  const priced = tips.filter((job) => job.sell_total_cents !== null && job.sell_total_cents > 0).length;
  const revisions = tips.filter((job) => job.previous_bid_id).length;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Scope review</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Scope review</h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            Paste a GC scope-change note against a saved job. BidGap compares the note with the current revision, flags unresolved work, and prepares a private draft. Prices come from the saved rate card. No live model is called. You confirm which changes to write.
          </p>
        </div>
        <Link href="/dashboard/estimates/new" className={`${buttonClass("secondary")} w-fit`}>
          <FilePlus2 aria-hidden="true" className="size-4" />
          Create New Job
        </Link>
      </header>

      {error ? (
        <Alert tone="error" title="Jobs did not load">
          The account could not be read ({error.code}).
        </Alert>
      ) : tips.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-10">
          <h2 className="text-lg font-semibold">No jobs to analyze</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Create an estimate first. Scope review works from a saved job and your rate card. Drafts are not stored on this list.
          </p>
          <Link href="/dashboard/estimates/new" className={`${buttonClass()} mt-5`}>
            Create New Job
          </Link>
        </section>
      ) : (
        <>
          <section aria-label="Analysis readiness" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ReadyMetric label="Jobs ready to analyze" value={String(tips.length)} note="Latest revision of each saved project" />
            <ReadyMetric label="Priced jobs" value={String(priced)} note="Quoted totals stay on this account" />
            <ReadyMetric
              label="Later revisions"
              value={String(revisions)}
              note={revisions === 0 ? "Current jobs are original estimates" : "These jobs already have an earlier revision"}
            />
          </section>
          <p className="text-sm leading-6 text-muted-foreground">
            Drafts are prepared on the job page. Confirmed changes can be written there. Unresolved work is shown and not written. Cost and profit stay private.
          </p>
          <IntelligenceJobList jobs={tips} />
        </>
      )}
    </div>
  );
}

function ReadyMetric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className={cardClass("px-5 py-5")}>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{note}</p>
    </article>
  );
}

function IntelligenceJobList({ jobs }: { jobs: JobRow[] }) {
  return (
    <>
      <div className={`${cardClass("hidden overflow-hidden xl:block")}`}>
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)_8.5rem_8rem_9.5rem_auto] gap-4 border-b border-border bg-muted/50 px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <span>Project</span>
          <span>Client</span>
          <span>Job status</span>
          <span>Quoted</span>
          <span>Analysis</span>
          <span className="text-right">Actions</span>
        </div>
        <ul>
          {jobs.map((job) => (
            <li key={job.id} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)_8.5rem_8rem_9.5rem_auto] items-center gap-4 border-b border-border px-5 py-4 last:border-0 hover:bg-muted/30">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{job.project_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {revisionLabel(job)} · Created {formatCreated(job.created_at)}
                </p>
              </div>
              <p className="truncate text-sm text-foreground">{job.client_name}</p>
              <JobMarks job={job} />
              <p className="text-sm font-semibold tabular-nums">{formatCents(job.sell_total_cents)}</p>
              <Badge tone="draft">Ready to analyze</Badge>
              <div className="flex justify-end">
                <Link href={`/dashboard/intelligence/${job.id}`} className={buttonClass()}>
                  <ScanSearch aria-hidden="true" className="size-4" />
                  Analyze
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <ul className="grid grid-cols-1 gap-3 xl:hidden">
        {jobs.map((job) => (
          <li key={job.id} className={cardClass("px-4 py-4")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{job.project_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{job.client_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {revisionLabel(job)} · Created {formatCreated(job.created_at)}
                </p>
              </div>
              <JobMarks job={job} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Quoted</dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums">{formatCents(job.sell_total_cents)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Analysis</dt>
                <dd className="mt-1">
                  <Badge tone="draft">Ready to analyze</Badge>
                </dd>
              </div>
            </dl>
            <Link href={`/dashboard/intelligence/${job.id}`} className={`${buttonClass()} mt-4 w-full`}>
              <ScanSearch aria-hidden="true" className="size-4" />
              Analyze
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function JobMarks({ job }: { job: JobRow }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {statusMarks(job).map((mark) => (
        <Badge key={mark.tone} tone={mark.tone}>
          {mark.label}
        </Badge>
      ))}
    </div>
  );
}
