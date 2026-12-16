import { formatCents, signedCents } from "@/app/lib/money";
import type { LineRow } from "@/app/lib/oak-street";

type Tone = "added" | "changed" | "removed" | "unchanged";

type DiffRow = {
  key: string;
  description: string;
  leftQty: string | null;
  leftSell: string | null;
  leftCost: string | null;
  rightQty: string | null;
  rightSell: string | null;
  rightCost: string | null;
  pill: string;
  tone: Tone;
};

const EDGE: Record<Tone, string> = {
  added: "border-l-status-added",
  changed: "border-l-status-changed",
  removed: "border-l-status-removed",
  unchanged: "border-l-border",
};

const PILL: Record<Tone, string> = {
  added: "bg-badge-added-bg text-badge-added-fg",
  changed: "bg-badge-changed-bg text-badge-changed-fg",
  removed: "bg-badge-removed-bg text-badge-removed-fg",
  unchanged: "bg-badge-unchanged-bg text-badge-unchanged-fg",
};

export function ScopeDiff({
  lines1,
  lines2,
  leftTitle,
  rightTitle,
  leftTotal,
  rightTotal,
  hideCost,
}: {
  lines1: LineRow[];
  lines2: LineRow[];
  leftTitle: string;
  rightTitle: string;
  leftTotal: string;
  rightTotal: string;
  hideCost: boolean;
}) {
  const rows = buildRows(lines1, lines2);

  return (
    <section aria-label="Revision comparison" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <Header title={leftTitle} total={leftTotal} />
        <ul>
          {rows.map((row) => (
            <li key={row.key} className={`border-t border-l-4 border-slate-200 ${EDGE[row.tone]}`}>
              <Side
                label="Revision 1"
                description={row.description}
                quantity={row.leftQty}
                sell={row.leftSell}
                cost={hideCost ? null : row.leftCost}
                struck={row.tone === "removed"}
              />
            </li>
          ))}
        </ul>
      </article>
      <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <Header title={rightTitle} total={rightTotal} />
        <ul>
          {rows.map((row) => (
            <li key={row.key} className={`border-t border-l-4 border-slate-200 ${EDGE[row.tone]}`}>
              <div className="flex items-start justify-between gap-3">
                <Side
                  label="Revision 2"
                  description={row.description}
                  quantity={row.rightQty}
                  sell={row.rightSell}
                  cost={hideCost ? null : row.rightCost}
                  struck={false}
                />
                <p className={`mt-3 mr-4 inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums ${PILL[row.tone]}`}>
                  {row.pill}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

function Header({ title, total }: { title: string; total: string }) {
  return (
    <div className="px-4 py-2.5">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="font-mono text-sm text-slate-500">{total}</p>
    </div>
  );
}

function Side({
  label,
  description,
  quantity,
  sell,
  cost,
  struck,
}: {
  label: string;
  description: string;
  quantity: string | null;
  sell: string | null;
  cost: string | null;
  struck: boolean;
}) {
  return (
    <div className="px-4 py-2.5">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground lg:sr-only">{label}</p>
      <p className={`text-sm font-semibold text-slate-800 ${struck ? "line-through decoration-status-removed" : ""}`}>{description}</p>
      <p className="font-mono text-sm text-slate-500">{quantity ?? "Not on this revision"}</p>
      {sell ? <p className="mt-1 font-mono text-sm font-semibold text-slate-900">{sell}</p> : null}
      {cost ? <p className="font-mono text-sm text-slate-500">{cost}</p> : null}
    </div>
  );
}

function buildRows(lines1: LineRow[], lines2: LineRow[]): DiffRow[] {
  const left = new Map(lines1.map((line) => [line.line_key, line]));
  const right = new Map(lines2.map((line) => [line.line_key, line]));
  const keys = [
    ...lines1.map((line) => line.line_key),
    ...lines2.filter((line) => !left.has(line.line_key)).map((line) => line.line_key),
  ];

  return keys.map((key) => {
    const before = left.get(key);
    const after = right.get(key);
    const description = after?.description ?? before?.description ?? key;
    if (before && !after) {
      return row(key, description, before, null, "removed", removedPill(before));
    }
    if (!before && after) {
      return row(key, description, null, after, "added", addedPill(after));
    }
    if (before && after && Number(before.quantity) !== Number(after.quantity)) {
      return row(key, description, before, after, "changed", changedPill(before, after));
    }
    return row(key, description, before ?? null, after ?? null, "unchanged", "No change");
  });
}

function row(
  key: string,
  description: string,
  before: LineRow | null,
  after: LineRow | null,
  tone: Tone,
  pill: string,
): DiffRow {
  return {
    key,
    description,
    leftQty: before ? `${formatQuantity(before.quantity)} ${before.unit_label}` : null,
    leftSell: money(before?.line_sell_cents ?? null),
    leftCost: before?.line_cost_cents == null ? null : `Cost ${formatCents(before.line_cost_cents)}`,
    rightQty: after ? `${formatQuantity(after.quantity)} ${after.unit_label}` : null,
    rightSell: after ? (money(after.line_sell_cents) ?? "Needs a rate") : null,
    rightCost: after?.line_cost_cents == null ? null : `Cost ${formatCents(after.line_cost_cents)}`,
    pill,
    tone,
  };
}

function removedPill(line: LineRow): string {
  return line.line_sell_cents == null ? "REMOVED" : `REMOVED · ${signedCents(-line.line_sell_cents)}`;
}

function addedPill(line: LineRow): string {
  return line.line_sell_cents == null ? "NEEDS A RATE" : `ADDED · ${signedCents(line.line_sell_cents)}`;
}

function changedPill(before: LineRow, after: LineRow): string {
  const quantity = Number(after.quantity) - Number(before.quantity);
  const amount = `${quantity > 0 ? "+" : ""}${formatQuantity(quantity)} ${after.unit_label}`;
  if (before.line_sell_cents == null || after.line_sell_cents == null) return amount;
  return `${amount} · ${signedCents(after.line_sell_cents - before.line_sell_cents)}`;
}

function money(cents: number | null): string | null {
  return cents == null ? null : formatCents(cents);
}

function formatQuantity(value: number | string): string {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return String(value);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(number);
}
