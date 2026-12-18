import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Alert, buttonClass } from "@/app/components/design";
import { RevisionPanel } from "@/app/dashboard/job-creator";
import { loadAccountJobs } from "@/app/dashboard/load-jobs";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Estimates",
  description: "Start an original estimate or the next revision of a project.",
};

export default async function EstimatesPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");

  const { tips, error } = await loadAccountJobs(session.client);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Estimates</h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            An original estimate starts a new project. A later revision copies the latest scope and its quoted prices.
          </p>
        </div>
        <Link href="/dashboard/estimates/new" className={`${buttonClass()} w-fit`}>
          Create New Estimate
        </Link>
      </header>
      {error ? (
        <Alert tone="error" title="Jobs did not load">
          A later revision needs the project list ({error.code}).
        </Alert>
      ) : (
        <RevisionPanel tips={tips.map((bid) => ({ id: bid.id, label: `${bid.project_name} · revision ${bid.revision}` }))} />
      )}
    </div>
  );
}
