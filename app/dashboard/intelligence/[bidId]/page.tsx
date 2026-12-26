import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { buttonClass, cardClass } from "@/app/components/design";
import { IntelligenceAgent } from "@/app/components/intelligence-agent";
import { loadOwnerJob } from "@/app/lib/owner-job";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Scope review",
  description: "Review a GC scope-change note. Prices come from the saved rate card. No live model is called.",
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
          Back to scope review
        </Link>
      </section>
    );
  }

  const current = job.data.revision2;

  return (
    <IntelligenceAgent
      bidId={current.id}
      projectName={current.project_name}
      clientName={current.client_name}
      revision={current.revision}
      estimateOnly={job.data.estimateOnly === true}
      status={current.status}
      approvalStatus={current.approval_status ?? null}
      createdAt={current.created_at ?? null}
      sellTotalCents={current.sell_total_cents}
    />
  );
}
