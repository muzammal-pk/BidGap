import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { buttonClass, cardClass } from "@/app/components/design";
import { ContractorShell, type ContractorNavItem } from "@/app/components/contractor-shell";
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

  if (!result.ok && result.signedOut) redirect("/sign-in?next=dashboard");

  if (!result.ok) {
    const notice = (
      <section className={cardClass("max-w-xl p-5")}>
        <h1 className="text-xl font-semibold">This job is not on your account</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{result.message}</p>
        <Link href="/dashboard" className={`${buttonClass()} mt-4`}>
          Back to Jobs
        </Link>
      </section>
    );
    if (!session) return <main className="mx-auto max-w-7xl px-4 py-8">{notice}</main>;
    return (
      <ContractorShell signedIn name={session.name} email={session.email} nav={JOB_NAV}>
        {notice}
      </ContractorShell>
    );
  }

  return (
    <Workspace
      data={result.data}
      mode="owner"
      account={session ? { name: session.name, email: session.email } : null}
    />
  );
}

const JOB_NAV: ContractorNavItem[] = [
  { id: "overview", href: "/dashboard", label: "Overview" },
  { id: "jobs", href: "/dashboard#jobs", label: "My Jobs" },
  { id: "estimates", href: "/dashboard#new-job", label: "Estimates" },
  { id: "rates", href: "/dashboard/rates", label: "Rate Card" },
];
