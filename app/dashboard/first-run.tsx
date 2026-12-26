"use client";

import { buttonClass, cardClass } from "@/app/components/design";
import { useState } from "react";

export function FirstRunGuide() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <section className={cardClass("p-6 sm:p-8")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">First project</p>
          <h2 className="mt-1 text-lg font-semibold">Start here</h2>
        </div>
        <button type="button" className={buttonClass("ghost")} onClick={() => setVisible(false)}>
          Skip
        </button>
      </div>
      <ol className="mt-5 grid gap-4 sm:grid-cols-3">
        <li className="rounded-xl bg-canvas px-4 py-4">
          <p className="text-sm font-semibold text-foreground">1. Configure rates</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Use sample painting rates, a blank card, or prices you type. Private cost stays off the client quotation.</p>
        </li>
        <li className="rounded-xl bg-canvas px-4 py-4">
          <p className="text-sm font-semibold text-foreground">2. Create an estimate</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Add the scope. A line stays unpriced until a rate matches it or you enter a price.</p>
        </li>
        <li className="rounded-xl bg-canvas px-4 py-4">
          <p className="text-sm font-semibold text-foreground">3. Share the quotation</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">The client link shows the quotation only.</p>
        </li>
      </ol>
    </section>
  );
}
