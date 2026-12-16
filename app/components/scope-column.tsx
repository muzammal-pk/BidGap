import type { ReactNode } from "react";
import { LineBadge, type BadgeKind } from "@/app/components/line-badge";
import { formatCents } from "@/app/lib/money";
import type { LineRow } from "@/app/lib/oak-street";

export type ScopeLine = {
  id: string;
  description: string;
  quantityLabel: string;
  badge: BadgeKind | null;
  sellLabel: string;
  costLabel: string | null;
  matchLabel: string | null;
};

const MATCH_LABEL: Record<string, string> = {
  fts: "Matched by full-text search",
  trgm: "Matched by spelling match",
};

export function quantityLabel(line: LineRow, previous: LineRow | undefined): string {
  const next = formatQuantity(line.quantity);
  if (line.change_kind === "quantity_changed" && previous) {
    return `${formatQuantity(previous.quantity)} → ${next} ${line.unit_label}`;
  }
  return `${next} ${line.unit_label}`;
}

function formatQuantity(value: number | string): string {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return String(value);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(number);
}

export function toScopeLine(line: LineRow, previous: LineRow | undefined, badge: BadgeKind | null): ScopeLine {
  const sell = line.line_sell_cents === null ? null : formatCents(line.line_sell_cents);
  const cost = line.line_cost_cents === null ? null : formatCents(line.line_cost_cents);
  return {
    id: line.id,
    description: line.description,
    quantityLabel: quantityLabel(line, previous),
    badge,
    sellLabel: sell ?? "Not priced",
    costLabel: cost ? `Cost ${cost}` : null,
    matchLabel: line.match_method ? (MATCH_LABEL[line.match_method] ?? null) : null,
  };
}

const ROW_EDGE: Record<BadgeKind, string> = {
  ADDED: "border-l-4 border-l-status-added",
  "QUANTITY CHANGED": "border-l-4 border-l-status-changed",
  REMOVED: "border-l-4 border-l-status-removed",
  UNCHANGED: "border-l-4 border-l-border",
};

export function ScopeColumn({
  title,
  totalLabel,
  lines,
  intro,
}: {
  title: string;
  totalLabel: string;
  lines: ScopeLine[];
  intro?: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground tabular-nums">{totalLabel}</p>
      </div>
      {intro}
      <ul className="flex flex-col gap-3">
        {lines.map((line) => (
          <li
            key={line.id}
            className={`rounded-md border border-border p-3 ${line.badge ? ROW_EDGE[line.badge] : "border-l-4 border-l-border"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className={`font-medium ${line.badge === "REMOVED" ? "line-through decoration-status-removed" : ""}`}>
                {line.description}
              </p>
              {line.badge ? <LineBadge kind={line.badge} /> : null}
            </div>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">{line.quantityLabel}</p>
            <p className="mt-2 font-semibold tabular-nums">{line.sellLabel}</p>
            {line.costLabel ? (
              <p className="text-sm text-muted-foreground tabular-nums">{line.costLabel}</p>
            ) : null}
            {line.matchLabel ? <p className="mt-1 text-sm">{line.matchLabel}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

