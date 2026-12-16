export function formatCents(cents: number | null, empty = "—"): string {
  if (cents === null) return empty;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

export function signedCents(cents: number): string {
  const body = formatCents(Math.abs(cents), "$0.00");
  return cents >= 0 ? `+${body}` : `-${body}`;
}

export function dollarsToCents(raw: string): number | null {
  const text = raw.trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const cents = Math.round(Number(text) * 100);
  if (!Number.isFinite(cents) || cents < 0 || cents > 10_000_000) return null;
  return cents;
}

export function centsToDollarInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function marginPercent(costCents: number, sellCents: number): string {
  if (sellCents <= 0) return "—";
  return `${(((sellCents - costCents) / sellCents) * 100).toFixed(1)}%`;
}
