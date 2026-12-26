import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { buttonClass, cardClass } from "@/app/components/design";
import { IntelligenceAgent } from "@/app/components/intelligence-agent";
import { loadOwnerJob } from "@/app/lib/owner-job";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Analyze job",
  description: "Review a GC scope-change note and a private revision draft.",
};

export default async function IntelligenceJobPage({ params }: { params: Promise<{ bidId: string }> }) {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");
  const { bidId } = await params;
  const job = await loadOwnerJob(bidId);

  if (!job.ok) {
    return (
      <section className={cardClass("max-w-xl p-5")}>
        <h1 className="text-xl font-semibold">This job cannot be analyzed</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {job.signedOut ? "Sign in to analyze a job." : "This saved bid is not available on your account."}
        </p>
        <Link href="/dashboard/intelligence" className={`${buttonClass()} mt-4`}>
          Back to Intelligence Agent
        </Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href="/dashboard/intelligence" className="text-sm font-medium text-brand underline-offset-4 hover:underline">
        Back to Intelligence Agent
      </Link>
      <IntelligenceAgent
        bidId={job.data.revision2.id}
        projectName={job.data.revision2.project_name}
        clientName={job.data.revision2.client_name}
      />
    </div>
  );
}
