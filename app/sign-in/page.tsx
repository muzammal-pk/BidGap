import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/app/components/design";
import { LogoMark } from "@/app/components/logo-mark";
import { ContinueAsGuest } from "@/app/components/continue-as-guest";
import { SignOutButton } from "@/app/components/sign-out-button";
import { visibleAccountEmail } from "@/app/lib/guest-account";
import { readSession } from "@/app/lib/session";
import { SignInForm } from "@/app/sign-in/sign-in-form";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; mode?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const creating = params.mode === "up";
  return {
    title: creating ? "BidGap — Create account" : "BidGap — Sign in",
    description: "Sign in or create a BidGap account to price estimates and share client quotations.",
  };
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; mode?: string }>;
}) {
  const params = await searchParams;
  const next = params.next === "clone" || params.next === "dashboard" || params.next === "rates" ? params.next : "";
  const initialError = params.error ?? "";
  const initialMode = params.mode === "up" ? "up" : "in";
  const session = await readSession();
  const visibleEmail = visibleAccountEmail(session?.email);

  return (
    <div className="min-h-dvh bg-canvas text-base text-foreground">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-20 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to sign in
      </a>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2 rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <LogoMark className="size-7" />
            BidGap
          </Link>
          <div className="flex items-center gap-3">
            {session ? <SignOutButton /> : null}
            <Link href="/" className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline">
              Back to BidGap
            </Link>
          </div>
        </div>
      </header>
      <main id="content" className="mx-auto grid w-full max-w-5xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:py-14">
        <section>
          <p className="text-sm font-semibold text-brand">For painting contractors</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Price the estimate. Keep the cost private.</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            BidGap turns a scope into a client quotation. Your cost and profit stay on your account. The share link shows the quotation only.
          </p>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">A sample revision needs no account.</p>
          <ol className="mt-6 flex max-w-xl flex-col gap-3 text-sm leading-6">
            <li><span className="font-semibold">1. Set your rates.</span> Sample painting rates, a blank card, or prices you type.</li>
            <li><span className="font-semibold">2. Create an estimate.</span> Unmatched lines stay unpriced until you enter a price.</li>
            <li><span className="font-semibold">3. Share the quotation.</span> The client sees the total, not your margin.</li>
          </ol>
        </section>
        <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
          {session ? (
            <div className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold">You are signed in</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                {visibleEmail ? `Continue with ${visibleEmail}.` : "Continue to the jobs on this account."}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Link href={next === "rates" ? "/dashboard/rates" : "/dashboard"} className={`${buttonClass()} w-fit`}>
                  Go to your jobs
                </Link>
                <SignOutButton tone="inline" />
              </div>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-semibold">{next === "clone" ? "Sign in to load the sample job" : "Your account"}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {next === "clone"
                  ? "This loads the sample job onto your account. The shared sample is not changed."
                  : "Sign in if you already have an account, or create one to start an estimate."}
              </p>
              <div className="mt-4">
                <SignInForm next={next} initialError={initialError} initialMode={initialMode} />
              </div>
              <div className="mt-5 flex flex-col gap-3 border-t border-border pt-4">
                <ContinueAsGuest />
                <Link href="/demo" className="inline-flex min-h-11 w-fit items-center text-sm font-medium text-brand underline-offset-4 hover:underline">
                  Load sample revision
                </Link>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
