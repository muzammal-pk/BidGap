"use client";

import { buttonClass } from "@/app/components/design";

export default function RateCardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-danger-fg/20 bg-danger-bg px-5 py-6 text-danger-fg">
      <h1 className="text-xl font-semibold">Your rate card did not load</h1>
      <p className="mt-2 max-w-lg text-sm leading-6">The rates could not be read. Quoted prices were not changed.</p>
      <button type="button" onClick={reset} className={`${buttonClass()} mt-4`}>
        Try again
      </button>
    </div>
  );
}
