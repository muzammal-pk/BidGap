"use client";

import { useState } from "react";
import { buttonClass, cardClass } from "@/app/components/design";

export function FirstRunGuide() {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;

  return (
    <section className={cardClass("p-6 sm:p-8")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-base font-semibold">Start here</h2>
        <button type="button" className={buttonClass("ghost")} onClick={() => setVisible(false)}>
          Skip
        </button>
      </div>
      <ol className="mt-3 flex flex-col gap-3 text-sm leading-6 text-muted-foreground">
        <li>
          <span className="font-semibold text-foreground">1. Configure rates.</span> Use sample painting rates, a blank card, or prices you type. Private cost stays off the client quotation.
        </li>
        <li>
          <span className="font-semibold text-foreground">2. Create an estimate.</span> Add the scope. A line stays unpriced until a rate matches it or you enter a price.
        </li>
        <li>
          <span className="font-semibold text-foreground">3. Share the quotation.</span> The client link shows the quotation only.
        </li>
      </ol>
    </section>
  );
}
