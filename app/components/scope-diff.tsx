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
  previousDescription: string | null;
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
  const changes = rows.filter((row) => row.tone !== "unchanged");
  const unchanged = rows.filter((row) => row.tone === "unchanged");

  return (
    <section aria-label="Revision comparison" className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">What changed</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
            {changes.length === 0
              ? "Nothing in the scope changed from the earlier revision."
              : `${changes.length} ${changes.length === 1 ? "line differs" : "lines differ"} from the earlier revision.`}
          </p>
        </div>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <p>
            <span className="block text-muted-foreground">{leftTitle}</span>
            <span className="font-medium tabular-nums">{leftTotal}</span>
          </p>
          <p>
            <span className="block text-muted-foreground">{rightTitle}</span>
            <span className="font-medium tabular-nums">{rightTotal}</span>
          </p>
        </div>
      </div>
      {changes.length === 0 ? null : (
        <ul className="overflow-hidden rounded-xl border border-border bg-card">
          {changes.map((row) => (
            <ChangeRow key={row.key} row={row} hideCost={hideCost} />
          ))}
        </ul>
      )}
      {unchanged.length > 0 ? (
        <details className="rounded-xl border border-border bg-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center px-5 text-sm font-medium text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            {unchanged.length} unchanged {unchanged.length === 1 ? "line" : "lines"}
          </summary>
          <ul className="border-t border-border">
            {unchanged.map((row) => (
              <li key={row.key} className="border-b border-border px-5 py-4 last:border-0">
                <p className="font-medium">{row.description}</p>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {row.rightQty ?? row.leftQty}
                  {row.rightSell ? ` · ${row.rightSell}` : ""}
                  {!hideCost && row.rightCost ? ` · ${row.rightCost}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function ChangeRow({ row, hideCost }: { row: DiffRow; hideCost: boolean }) {
  const movement =
    row.tone === "added"
      ? "Added to this revision"
      : row.tone === "removed"
        ? "Removed from this revision"
        : row.pill === "Description changed"
          ? "The wording changed. The quantity stayed the same."
          : row.leftQty && row.rightQty
            ? `${row.leftQty} to ${row.rightQty}`
            : "Quantity changed";
  return (
    <li className={`border-b border-l-4 border-border px-5 py-4 last:border-b-0 ${EDGE[row.tone]}`}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className={`font-semibold ${row.tone === "removed" ? "line-through decoration-status-removed" : ""}`}>{row.description}</p>
          <p className="mt-1 text-sm text-muted-foreground">{movement}</p>
          {row.previousDescription ? <p className="mt-1 text-sm text-muted-foreground">Description was “{row.previousDescription}”.</p> : null}
          <p className="mt-1 text-sm tabular-nums text-muted-foreground">
            {row.tone === "removed" ? (row.leftSell ?? "Not priced") : (row.rightSell ?? "Needs a rate")}
            {!hideCost && row.tone !== "removed" && row.rightCost ? ` · ${row.rightCost}` : ""}
            {!hideCost && row.tone === "removed" && row.leftCost ? ` · ${row.leftCost}` : ""}
          </p>
        </div>
        <p className={`inline-flex w-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums ${PILL[row.tone]}`}>{row.pill}</p>
      </div>
    </li>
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
    if (before && after && before.description !== after.description) {
      return row(key, description, before, after, "changed", "Description changed");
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
    previousDescription: before && after && before.description !== after.description ? before.description : null,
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
