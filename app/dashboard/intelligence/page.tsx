import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { buttonClass, cardClass, EmptyState } from "@/app/components/design";
import { loadAccountJobs, revisionLabel } from "@/app/dashboard/load-jobs";
import { formatCents } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Intelligence Agent",
  description: "Review a GC scope-change note against a saved job. Drafts stay private until you edit the estimate.",
};

export default async function IntelligenceIndexPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");
  const { tips, error } = await loadAccountJobs(session.client);

  return (
    <div className="flex flex-col gap-8">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight">Intelligence Agent</h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">
          Open a saved job, paste the GC note, and review the proposed revision. Cost and profit stay on this account.
        </p>
      </header>
      {error ? (
        <p className={cardClass("px-5 py-4 text-sm")}>Jobs did not load ({error.code}).</p>
      ) : tips.length === 0 ? (
        <EmptyState
          title="No jobs to analyze"
          action={
            <Link href="/dashboard/estimates/new" className={buttonClass()}>
              Create New Job
            </Link>
          }
        >
          Create an estimate first. The Intelligence Agent works from a saved job and your rate card.
        </EmptyState>
      ) : (
        <ul className={cardClass("divide-y divide-border")}>
          {tips.map((job) => (
            <li key={job.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">{job.project_name}</p>
                <p className="text-sm text-muted-foreground">
                  {job.client_name} · {revisionLabel(job)} · Client {formatCents(job.sell_total_cents)}
                </p>
              </div>
              <Link href={`/dashboard/intelligence/${job.id}`} className={buttonClass()}>
                Analyze job
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
