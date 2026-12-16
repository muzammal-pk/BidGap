import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/app/components/app-shell";
import { pageFrame, studioCard } from "@/app/components/ui";
import { readSession } from "@/app/lib/session";
import { SignInForm } from "@/app/sign-in/sign-in-form";

export const metadata: Metadata = {
  title: "BidGap — Sign in",
  description: "Sign in to save a private copy of Riley Cho’s rate card.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = params.next === "clone" || params.next === "dashboard" ? params.next : "";
  const initialError = params.error ?? "";
  const session = await readSession();

  return (
    <AppShell active="sign-in" signedIn={session !== null}>
      <main className={pageFrame}>
        <section className={`${studioCard} mx-auto w-full max-w-md p-4`}>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Sign in</h1>
          <p className="mt-1 text-sm">
            Create an account to copy the Oak Street rate card onto your user. The demo on the home page stays shared.
          </p>
          <div className="mt-4">
            <SignInForm next={next} initialError={initialError} />
          </div>
          <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-primary">
            Back to the demo
          </Link>
        </section>
      </main>
    </AppShell>
  );
}
