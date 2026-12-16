"use client";

import { Check, Circle, X } from "lucide-react";
import { useState, type ReactNode } from "react";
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
  const [open, setOpen] = useState(true);
  if (!open) return null;

  const priced = status === "priced";
  const incoming = status === "incoming";
  const changes = countChanges(lines1, lines2);
  const openLines = lines2.filter((line) => line.line_sell_cents === null || line.line_cost_cents === null).length;

  return (
    <section aria-label="How it works" className="border-b border-slate-200 bg-slate-50 px-6 py-3">
      <div className="mx-auto flex max-w-7xl items-stretch gap-3">
        <ol className="grid min-w-0 flex-1 grid-cols-3 gap-3">
          <Step
            done
            icon={<Check className="size-3.5" aria-hidden="true" />}
            label={estimateOnly ? "1. Project details" : "1. Review Scope Diff"}
            detail={estimateOnly ? "Original estimate" : `${changes} ${changes === 1 ? "change" : "changes"} detected in Rev 2`}
          />
          <Step
            done={priced}
            active={incoming || !priced}
            icon={priced ? <Check className="size-3.5" aria-hidden="true" /> : <Circle className="size-3.5" aria-hidden="true" />}
            label={estimateOnly ? "2. Scope lines" : "2. Price the Gap"}
            detail={estimateOnly ? `${lines2.length - openLines} ready · ${openLines} need a rate` : priced ? "Priced" : "Ready when you are"}
          />
          <Step
            active={priced}
            icon={<Circle className="size-3.5" aria-hidden="true" />}
            label="3. Send Client Link"
            detail="Costs hidden via Postgres RLS"
          />
        </ol>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Dismiss how it works"
          className="inline-flex size-8 shrink-0 items-center justify-center self-center rounded-md text-slate-400 hover:bg-white hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function Step({
  label,
  detail,
  icon,
  done = false,
  active = false,
}: {
  label: string;
  detail: string;
  icon: ReactNode;
  done?: boolean;
  active?: boolean;
}) {
  const face = done
    ? "border-emerald-200 bg-white text-emerald-700"
    : active
      ? "border-blue-200 bg-white text-blue-700"
      : "border-slate-200 bg-white text-slate-500";

  return (
    <li className={`flex h-full min-w-0 items-center gap-2 rounded-lg border px-3 py-2 ${face}`}>
      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-slate-50">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold">{label}</span>
        <span className="block truncate text-xs">{detail}</span>
      </span>
    </li>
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
