import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ContractorShell, contractorNav } from "@/app/components/contractor-shell";
import { readSession } from "@/app/lib/session";

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashboardLayoutLoading />}>
      <DashboardFrame>{children}</DashboardFrame>
    </Suspense>
  );
}

async function DashboardFrame({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await readSession();
  if (!session) {
    const headerList = await headers();
    const path = `${headerList.get("next-url") ?? ""} ${headerList.get("x-matched-path") ?? ""}`;
    redirect(path.includes("/dashboard/rates") ? "/sign-in?next=rates" : "/sign-in?next=dashboard");
  }

  return (
    <ContractorShell signedIn={session !== null} name={session?.name ?? null} email={session?.email ?? null} nav={contractorNav}>
      {children}
    </ContractorShell>
  );
}

function DashboardLayoutLoading() {
  return (
    <div className="flex flex-col gap-6 px-4 py-6 sm:px-6" aria-busy="true">
      <p className="text-sm text-muted-foreground">Loading your jobs…</p>
      <div className="h-72 rounded-2xl border border-border bg-card" aria-hidden="true" />
    </div>
  );
}
