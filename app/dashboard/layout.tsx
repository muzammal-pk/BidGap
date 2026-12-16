import { connection } from "next/server";
import { ContractorShell, type ContractorNavItem } from "@/app/components/contractor-shell";
import { readSession } from "@/app/lib/session";

export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  await connection();
  const session = await readSession();
  let rateCardHref: string | null = null;
  if (session) {
    const latest = await session.client.from("bids").select("id").order("created_at", { ascending: false }).limit(1);
    const row = (latest.data ?? [])[0] as { id: string } | undefined;
    if (row?.id) rateCardHref = `/b/${row.id}`;
  }

  const nav: ContractorNavItem[] = [
    { id: "overview", href: "/dashboard", label: "Overview" },
    { id: "jobs", href: "/dashboard#jobs", label: "My Jobs" },
    { id: "estimates", href: "/dashboard#new-job", label: "Estimates" },
  ];
  if (rateCardHref) nav.push({ id: "rates", href: rateCardHref, label: "Rate Card" });

  return (
    <ContractorShell signedIn={session !== null} name={session?.name ?? null} email={session?.email ?? null} nav={nav}>
      {children}
    </ContractorShell>
  );
}
