"use client";

import { ChevronDown } from "lucide-react";
import type { LineRow } from "@/app/lib/oak-street";

export function HowItWorks({
  status,
  lines1,
  lines2,
  estimateOnly = false,
}: {
  status: string;
  lines1: LineRow[];
  lines2: LineRow[];
  estimateOnly?: boolean;
}) {
  const priced = status === "priced";
  const changes = countChanges(lines1, lines2);
  const openLines = lines2.filter((line) => line.line_sell_cents === null || line.line_cost_cents === null);
  const previousKeys = new Set(lines1.map((line) => line.line_key));
  const carriedOpen = openLines.filter((line) => previousKeys.has(line.line_key)).length;
  const matchOpen = openLines.length - carriedOpen;

  return (
    <details className="group rounded-2xl border border-border/90 bg-card shadow-[0_1px_1px_rgba(4,47,46,0.04),0_16px_32px_-24px_rgba(4,47,46,0.28)]">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 text-sm font-medium text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        How this screen works
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <ol className="grid gap-3 border-t border-border px-4 py-4 sm:px-5 md:grid-cols-3">
        <li className="text-sm">
          <p className="font-semibold text-foreground">{estimateOnly ? "1. Check the scope" : "1. Compare the revisions"}</p>
          <p className="mt-1 leading-6 text-muted-foreground">
            {estimateOnly ? "This is the original estimate." : `${changes} ${changes === 1 ? "line is" : "lines are"} different from the earlier scope.`}
          </p>
        </li>
        <li className="text-sm">
          <p className="font-semibold text-foreground">2. Price the lines</p>
          <p className="mt-1 leading-6 text-muted-foreground">
            {priced
              ? "The lines have prices. A reprice waits for your confirmation."
              : `${lines2.length - openLines.length} priced · ${carriedOpen} will keep the last quoted price · ${matchOpen} ${matchOpen === 1 ? "needs a match" : "need a match"}.`}
          </p>
        </li>
        <li className="text-sm">
          <p className="font-semibold text-foreground">3. Send the client link</p>
          <p className="mt-1 leading-6 text-muted-foreground">The client sees the quotation only. Profit and cost stay here.</p>
        </li>
      </ol>
    </details>
  );
}

function countChanges(lines1: LineRow[], lines2: LineRow[]): number {
  const left = new Map(lines1.map((line) => [line.line_key, line]));
  const right = new Map(lines2.map((line) => [line.line_key, line]));
  const keys = new Set([...left.keys(), ...right.keys()]);
  let changes = 0;
  for (const key of keys) {
    const before = left.get(key);
    const after = right.get(key);
    if (!before || !after || Number(before.quantity) !== Number(after.quantity)) changes += 1;
  }
  return changes;
}
