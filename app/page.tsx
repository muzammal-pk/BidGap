import type { Metadata } from "next";
import Link from "next/link";
import { ContinueAsGuest } from "@/app/components/continue-as-guest";
import { homeButtonClass } from "@/app/components/design";
import { LogoMark } from "@/app/components/logo-mark";
import { SignOutButton } from "@/app/components/sign-out-button";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap",
  description: "Price a contractor revision. Keep your cost off the client link.",
};

const steps = [
  {
    title: "See the revision",
    body: "Compare the last bid with the new scope. Added, removed, and changed lines stay visible.",
  },
  {
    title: "Price the gap",
    body: "Carried lines keep the last quoted price. Only the new lines need a match.",
  },
  {
    title: "Share the quote",
    body: "The client sees the total. Your cost and profit stay on this account.",
  },
] as const;

const sampleChanges = [
  "Living room walls grew from 420 to 480 sqft",
  "Front door removed from the job",
  "Hall walls added",
  "Bedroom ceiling added as “Bdrm ceil refresh”",
] as const;

export default async function HomePage() {
  const session = await readSession();
  const homePrimary = homeButtonClass();
  const homeSecondary = homeButtonClass("secondary");

  return (
    <div className="min-h-dvh bg-canvas text-base text-foreground">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-20 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2 rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <LogoMark className="size-7" />
            BidGap
          </Link>
          {session ? <SignOutButton /> : null}
        </div>
      </header>
      <main id="content" className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <section className="overflow-hidden rounded-[1.75rem] border border-border/90 bg-card shadow-[0_1px_1px_rgba(4,47,46,0.04),0_18px_40px_-28px_rgba(4,47,46,0.35)]">
          <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(20rem,0.95fr)]">
            <div className="flex flex-col justify-between gap-8 px-5 py-6 sm:px-8 sm:py-8">
              <div className="flex flex-col gap-4">
                <p className="text-sm font-semibold text-brand">For painting contractors</p>
                <h1 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-[2.35rem] sm:leading-tight">
                  Price only the change in a revision.
                </h1>
                <p className="max-w-xl text-base leading-7 text-muted-foreground">
                  A general contractor sends a new scope. BidGap prices the gap, keeps your cost private, and opens a client quote with the total only.
                </p>
                {session ? (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm text-muted-foreground">You are signed in. Open the dashboard to continue your jobs.</p>
                    <Link href="/dashboard" className={`${homePrimary} w-fit`}>
                      Open dashboard
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href="/sign-in?next=dashboard" className={homePrimary}>
                      Sign in
                    </Link>
                    <Link href="/sign-in?next=dashboard&mode=up" className={homeSecondary}>
                      Create account
                    </Link>
                    <ContinueAsGuest className={homeSecondary} />
                  </div>
                )}
              </div>
              <p className="text-sm leading-6 text-muted-foreground">
                {session
                  ? "Open the dashboard to continue your jobs, or load the sample revision."
                  : "The sample revision needs no account. Sign in, create an account, or continue as guest to use the dashboard."}
              </p>
            </div>

            <aside className="border-t border-border bg-canvas px-5 py-6 sm:px-8 sm:py-8 lg:border-t-0 lg:border-l">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-brand uppercase">Sample revision</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight">Oak Street revision 2</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Riley Cho paints this house alone. The sample starts unpriced.
              </p>
              <ul className="mt-4 flex flex-col gap-2">
                {sampleChanges.map((change) => (
                  <li key={change} className="rounded-2xl bg-card px-3.5 py-2.5 text-sm leading-6 text-foreground shadow-[0_1px_0_rgba(15,118,110,0.06)]">
                    {change}
                  </li>
                ))}
              </ul>
              <Link href="/demo" className={`${homePrimary} mt-5 w-full`}>
                Load sample revision
              </Link>
            </aside>
          </div>
        </section>

        <section aria-label="How BidGap works" className="grid gap-3 sm:grid-cols-3">
          {steps.map((step, index) => (
            <article key={step.title} className="rounded-2xl border border-border/90 bg-card px-4 py-4 shadow-[0_1px_1px_rgba(4,47,46,0.04)]">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-brand-wash text-sm font-semibold text-brand">
                {index + 1}
              </span>
              <h2 className="mt-3 text-base font-semibold tracking-tight">{step.title}</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.body}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
