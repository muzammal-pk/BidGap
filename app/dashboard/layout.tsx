import { connection } from "next/server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ContractorShell, contractorNav } from "@/app/components/contractor-shell";
import { readSession } from "@/app/lib/session";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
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
