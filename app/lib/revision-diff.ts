import { formatCents, signedCents } from "@/app/lib/money";
import type { LineRow } from "@/app/lib/oak-street";

export type RevisionTone = "added" | "changed" | "removed" | "unchanged";

export type DiffRow = {
  key: string;
  description: string;
  leftQty: string | null;
  leftSell: string | null;
  leftCost: string | null;
  rightQty: string | null;
  rightSell: string | null;
  rightCost: string | null;
  pill: string;
  tone: RevisionTone;
  previousDescription: string | null;
};

export function buildRows(lines1: LineRow[], lines2: LineRow[]): DiffRow[] {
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
  tone: RevisionTone,
  pill: string,
): DiffRow {
  return {
    key,
    description,
    leftQty: before ? `${formatQuantity(before.quantity)} ${before.unit_label}` : null,
    leftSell: money(before?.line_sell_cents ?? null),
    leftCost: before?.line_cost_cents == null ? null : `Cost ${formatCents(before.line_cost_cents)}`,
    rightQty: after ? `${formatQuantity(after.quantity)} ${after.unit_label}` : null,
    rightSell: after ? (money(after.line_sell_cents) ?? unpricedLabel(before)) : null,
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
  return line.line_sell_cents == null ? "NEEDS A MATCH" : `ADDED · ${signedCents(line.line_sell_cents)}`;
}

function unpricedLabel(before: LineRow | null): string {
  return before ? "Will keep the last quoted price" : "Needs a match";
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
