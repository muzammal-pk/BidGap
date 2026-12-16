import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/app/components/app-shell";
import { pageFrame, studioCard } from "@/app/components/ui";
import { Workspace } from "@/app/components/workspace";
import { loadOwnerJob } from "@/app/lib/owner-job";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Saved rate card",
  description: "A private copy of the Oak Street job on the signed-in painter’s account.",
};

export default async function OwnerBidPage({ params }: { params: Promise<{ bidId: string }> }) {
  const { bidId } = await params;
  const [result, session] = await Promise.all([loadOwnerJob(bidId), readSession()]);

  if (!result.ok) {
    return (
      <AppShell active="workspace" signedIn={session !== null}>
      <main className={pageFrame}>
        <section className={`${studioCard} p-4`}>
        <h1 className="text-lg font-semibold">This bid is not on your account</h1>
        <p className="mt-3 max-w-2xl text-sm">{result.message}</p>
        <Link
          href={result.signedOut ? "/sign-in" : "/"}
          className="mt-6 inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
        >
          {result.signedOut ? "Sign in" : "Back to the demo"}
        </Link>
        </section>
      </main>
      </AppShell>
    );
  }

  return <Workspace data={result.data} mode="owner" signedIn={session !== null} />;
}
