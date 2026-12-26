import type { Metadata } from "next";
import { AppShell } from "@/app/components/app-shell";
import { pageFrame, studioCard } from "@/app/components/ui";
import { Workspace } from "@/app/components/workspace";
import { loadOakStreet } from "@/app/lib/oak-street";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Sample revision",
  description: "Load the sample contractor revision, price only the gap, and keep cost off the client link.",
};

export default async function DemoPage() {
  const [result, session] = await Promise.all([loadOakStreet(), readSession()]);

  return (
    <>
      {result.ok ? (
        <Workspace
          data={result.data}
          mode="demo"
          account={session ? { name: session.name, email: session.email } : null}
        />
      ) : (
        <AppShell active="workspace" signedIn={session !== null}>
          <main className={pageFrame}>
            <section className={`${studioCard} p-4`}>
              <h1 className="text-lg font-semibold">The sample revision is not loaded</h1>
              <p className="mt-2 max-w-2xl text-sm">{result.message}</p>
            </section>
          </main>
        </AppShell>
      )}
    </>
  );
}
