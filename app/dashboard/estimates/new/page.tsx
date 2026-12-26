import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { JobCreator } from "@/app/dashboard/job-creator";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — New estimate",
  description: "Create an original estimate from project details, scope, and a pricing choice.",
};

export default async function NewEstimatePage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=dashboard");

  const cards = await session.client.from("rate_cards").select("id").limit(1);
  const hasRateCard = (cards.data ?? []).length > 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <header>
        <Link href="/dashboard/estimates" className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline">
          Back to Estimates
        </Link>
        <p className="mt-2 text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">New estimate</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">New estimate</h1>
        <p className="mt-3 text-base leading-7 text-muted-foreground">Project details, scope, then a review. This creates the original estimate only.</p>
      </header>
      <JobCreator hasRateCard={hasRateCard} />
    </div>
  );
}
