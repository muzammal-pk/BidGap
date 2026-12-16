"use client";

import { signedCents } from "@/app/lib/money";
import type { LineRow } from "@/app/lib/oak-street";

type Zone = {
  id: string;
  name: string;
  delta: string;
  swatch: string;
};

export function DeltaBadges({ lines1, lines2 }: { lines1: LineRow[]; lines2: LineRow[] }) {
  const zones = buildZones(lines1, lines2);

  return (
    <ul aria-label="Revision 2 room deltas" className="grid shrink-0 grid-cols-2 gap-2">
      {zones.map((zone) => (
        <li
          key={zone.id}
          className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1"
        >
          <span className={`size-2 shrink-0 rounded-full ${zone.swatch}`} aria-hidden="true" />
          <span className="font-mono text-xs font-bold text-slate-900">{zone.delta}</span>
          <span className="truncate text-xs font-semibold text-slate-700">{zone.name}</span>
        </li>
      ))}
    </ul>
  );
}

function buildZones(lines1: LineRow[], lines2: LineRow[]): Zone[] {
  return [
    zone("living", "Living room", lines1, lines2, (text) => text.includes("living room wall"), "bg-amber-500"),
    zone("hall", "Hallway", lines1, lines2, (text) => text.startsWith("hall"), "bg-emerald-500"),
    zone("ceiling", "Bedroom ceiling", lines1, lines2, (text) => text.includes("bdrm") || text.includes("bedroom ceil"), "bg-emerald-300"),
    zone("door", "Front door", lines1, lines2, (text) => text.includes("door"), "bg-rose-500"),
  ];
}

function zone(
  id: string,
  name: string,
  lines1: LineRow[],
  lines2: LineRow[],
  match: (text: string) => boolean,
  swatch: string,
): Zone {
  const before = lines1.find((line) => match(line.description.toLowerCase()));
  const after = lines2.find((line) => match(line.description.toLowerCase()));
  let delta = "—";
  if (before && !after) {
    delta = before.line_sell_cents == null ? "Removed" : signedCents(-before.line_sell_cents);
  } else if (!before && after) {
    delta = after.line_sell_cents == null ? "ADDED" : signedCents(after.line_sell_cents);
  } else if (before?.line_sell_cents != null && after?.line_sell_cents != null) {
    const gap = after.line_sell_cents - before.line_sell_cents;
    delta = gap === 0 ? "No change" : signedCents(gap);
  }
  return { id, name, delta, swatch };
}
