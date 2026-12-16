"use client";

import { buttonClass } from "@/app/components/design";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-danger-fg/20 bg-danger-bg px-5 py-6 text-danger-fg">
      <h1 className="text-xl font-semibold">Your jobs did not load</h1>
      <p className="mt-2 max-w-lg text-sm leading-6">The account data could not be read. Your quotes were not changed.</p>
      <button type="button" onClick={reset} className={`${buttonClass()} mt-4`}>
        Try again
      </button>
    </div>
  );
}
