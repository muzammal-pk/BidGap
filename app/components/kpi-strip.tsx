import { Lock } from "lucide-react";
import { cardClass } from "@/app/components/design";
import { formatCents, signedCents } from "@/app/lib/money";

export function KpiStrip({
  sell,
  cost,
  previousSell,
  previousCost,
  hideInternal = false,
  estimateOnly = false,
}: {
  sell: number | null;
  cost: number | null;
  previousSell: number | null;
  previousCost: number | null;
  hideInternal?: boolean;
  estimateOnly?: boolean;
}) {
  const figures = jobFigures(sell, cost, previousSell, previousCost);

  const movement = estimateOnly
    ? figures.priced
      ? "Original estimate. This is the amount the client can see."
      : "Needs a price before this estimate is complete."
    : figures.sellDelta === null
      ? "Not priced yet."
      : `${signedCents(figures.sellDelta)} compared with the previous revision.`;

  return (
    <section aria-label="Job totals" className={`${cardClass("relative overflow-hidden")}`}>
      <div className="absolute inset-y-0 left-0 w-1 bg-success" aria-hidden="true" />
      <div className="px-6 py-6 sm:px-8 sm:py-7">
        <h2 className="text-sm font-medium text-muted-foreground">Client quotation</h2>
        <p className="mt-3 text-4xl font-semibold tracking-tight text-foreground tabular-nums">{figures.priced ? formatCents(sell) : "—"}</p>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground tabular-nums">{movement}</p>
      </div>
      {hideInternal ? (
        <p className="border-t border-border px-6 py-4 text-sm leading-6 text-muted-foreground sm:px-8">
          This is the client view. Your cost and profit stay on your account.
        </p>
      ) : (
        <dl className="grid border-t border-border sm:grid-cols-3">
          <div className="px-6 py-5 sm:px-8">
            <dt className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Lock aria-hidden="true" className="size-3.5" />
              Private cost
            </dt>
            <dd className="mt-2 text-xl font-semibold tabular-nums">{figures.priced ? formatCents(cost) : "—"}</dd>
          </div>
          <div className="border-t border-border px-6 py-5 sm:border-t-0 sm:border-l sm:px-8">
            <dt className="text-sm font-medium text-muted-foreground">Estimated profit</dt>
            <dd className="mt-2 text-xl font-semibold text-success tabular-nums">{figures.profit === null ? "—" : formatCents(figures.profit)}</dd>
          </div>
          <div className="border-t border-border px-6 py-5 sm:border-t-0 sm:border-l sm:px-8">
            <dt className="text-sm font-medium text-muted-foreground">Profit margin</dt>
            <dd className="mt-2 text-xl font-semibold text-success tabular-nums">{figures.margin === null ? "—" : `${figures.margin.toFixed(1)}%`}</dd>
          </div>
        </dl>
      )}
      {hideInternal ? null : <p className="border-t border-border px-6 py-3 text-sm text-muted-foreground sm:px-8">Private figures stay on this screen. They are not on the client link.</p>}
    </section>
  );
}

export function MarginBreakdown({
  sell,
  cost,
  previousSell,
  previousCost,
  hideInternal = false,
  embedded = false,
}: {
  sell: number | null;
  cost: number | null;
  previousSell: number | null;
  previousCost: number | null;
  hideInternal?: boolean;
  embedded?: boolean;
}) {
  const figures = jobFigures(sell, cost, previousSell, previousCost);
  const ready = figures.priced && figures.profit !== null && figures.margin !== null && figures.sellDelta !== null && cost !== null;
  const segments = ready
    ? [
        { key: "cost", label: `Contractor cost ${formatCents(cost)}`, amount: Math.max(cost, 0), className: "bg-status-changed" },
        {
          key: "profit",
          label: `Net profit ${formatCents(figures.profit)} · ${figures.margin!.toFixed(1)}%`,
          amount: Math.max(figures.profit!, 0),
          className: "bg-success",
        },
        {
          key: "delta",
          label: `Delta gain ${signedCents(figures.sellDelta!)}`,
          amount: Math.abs(figures.sellDelta!),
          className: "bg-brand",
        },
      ]
    : [];
  const total = segments.reduce((sum, segment) => sum + segment.amount, 0);

  const body = (
    <>
      {embedded ? null : <h2 className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">Live margin and cost breakdown</h2>}
      {hideInternal ? (
        <p className="mt-3 text-sm font-semibold text-foreground">
          GC preview. Internal cost and profit are hidden, which is what a signed-out contractor can see.
        </p>
      ) : (
        <>
          <div
            className="mt-3 flex h-3 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={ready ? segments.map((segment) => segment.label).join(". ") : "Not priced yet"}
          >
            {total > 0
              ? segments.map((segment) => (
                  <span
                    key={segment.key}
                    className={`${segment.className} h-full transition-[width] duration-200`}
                    style={{ width: `${(segment.amount / total) * 100}%` }}
                  />
                ))
              : null}
          </div>
          <ul className="mt-3 flex flex-col gap-1.5 text-sm font-semibold text-foreground">
            {ready ? (
              segments.map((segment) => (
                <li key={segment.key} className="inline-flex items-center gap-2 font-mono">
                  <span className={`size-2 rounded-full ${segment.className}`} aria-hidden="true" />
                  {segment.label}
                </li>
              ))
            ) : (
              <li>Not priced yet</li>
            )}
          </ul>
        </>
      )}
    </>
  );

  if (embedded) return <div aria-label="Margin breakdown">{body}</div>;

  return (
    <section aria-label="Margin breakdown" className={cardClass("p-4")}>
      {body}
    </section>
  );
}

function jobFigures(
  sell: number | null,
  cost: number | null,
  previousSell: number | null,
  previousCost: number | null,
) {
  const priced = sell !== null && cost !== null;
  const profit = priced ? sell - cost : null;
  const margin = priced && sell > 0 && profit !== null ? (profit / sell) * 100 : null;
  const sellDelta = priced ? sell - (previousSell ?? 0) : null;
  return { priced, profit, margin, sellDelta };
}
