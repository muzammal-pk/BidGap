"use client";

import { buttonClass, cardClass } from "@/app/components/design";

export default function QuoteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <section className={cardClass("px-5 py-8 sm:px-8")}>
        <h1 className="text-2xl font-semibold tracking-tight">The quotation did not load</h1>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">The share link could not be read. Nothing on the quotation was changed.</p>
        <button type="button" onClick={reset} className={`${buttonClass()} mt-4`}>
          Try again
        </button>
      </section>
    </main>
  );
}
