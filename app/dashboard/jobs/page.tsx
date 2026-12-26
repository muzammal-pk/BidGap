import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { FilePlus2 } from "lucide-react";
import { Alert, buttonClass } from "@/app/components/design";
import { JobBrowser } from "@/app/dashboard/jobs/job-browser";
import { loadAccountJobs } from "@/app/dashboard/load-jobs";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — My jobs",
  description: "Every project on this account, with the client quotation and private profit.",
};

export default async function JobsPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");

  const { tips, error } = await loadAccountJobs(session.client);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Jobs</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">My jobs</h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">The latest revision of each project. Quoted prices and profit stay on this account.</p>
        </div>
        <Link href="/dashboard/estimates/new" className={`${buttonClass()} w-fit`}>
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
          <h2 className="text-lg font-semibold">No jobs yet</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Create an estimate to start a project. The client quotation stays separate from your cost.</p>
          <Link href="/dashboard/estimates/new" className={`${buttonClass()} mt-5`}>
            Create New Job
          </Link>
        </section>
      ) : (
        <JobBrowser jobs={tips} />
      )}
    </div>
  );
}
