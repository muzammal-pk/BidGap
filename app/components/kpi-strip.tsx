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

  return (
    <section aria-label="Job totals" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <article className={cardClass("border-brand/30 bg-brand/[0.04] px-4 py-4")}>
        <h2 className="text-sm font-medium text-brand">Client quotation</h2>
        <span className="mt-2 inline-flex rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">Client sees this</span>
        <p className="mt-2 text-3xl font-semibold tracking-tight text-brand tabular-nums [text-decoration:none]">{figures.priced ? formatCents(sell) : "—"}</p>
        <p className="mt-2 text-sm leading-5 text-muted-foreground tabular-nums">
          {estimateOnly
            ? figures.priced
              ? "Original estimate. This is the amount the client can see."
              : "Needs a price before this estimate is complete."
            : figures.sellDelta === null
              ? "Not priced yet."
              : `${signedCents(figures.sellDelta)} compared with the previous revision.`}
        </p>
      </article>
      {hideInternal ? (
        <p className={`${cardClass("px-4 py-4 text-sm leading-6 text-muted-foreground")} sm:col-span-2 xl:col-span-3`}>
          This is the client view. Your cost and profit stay on your account.
        </p>
      ) : (
        <>
          <article className={cardClass("px-4 py-4")}>
            <h2 className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Lock aria-hidden="true" className="size-3.5" />
              Private cost
            </h2>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-foreground tabular-nums [text-decoration:none]">{figures.priced ? formatCents(cost) : "—"}</p>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">Only on this screen. Not on the client link.</p>
          </article>
          <article className={cardClass("px-4 py-4")}>
            <h2 className="text-sm font-medium text-muted-foreground">Estimated profit</h2>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-success tabular-nums [text-decoration:none]">{figures.profit === null ? "—" : formatCents(figures.profit)}</p>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">Private. Client price minus your cost.</p>
          </article>
          <article className={cardClass("px-4 py-4")}>
            <h2 className="text-sm font-medium text-muted-foreground">Profit margin</h2>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-success tabular-nums [text-decoration:none]">{figures.margin === null ? "—" : `${figures.margin.toFixed(1)}%`}</p>
            <p className="mt-2 text-sm leading-5 text-muted-foreground">Private. Not shown to the client.</p>
          </article>
        </>
      )}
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
        { key: "cost", label: `Contractor cost ${formatCents(cost)}`, amount: Math.max(cost, 0), className: "bg-amber-600" },
        {
          key: "profit",
          label: `Net profit ${formatCents(figures.profit)} · ${figures.margin!.toFixed(1)}%`,
          amount: Math.max(figures.profit!, 0),
          className: "bg-emerald-600",
        },
        {
          key: "delta",
          label: `Delta gain ${signedCents(figures.sellDelta!)}`,
          amount: Math.abs(figures.sellDelta!),
          className: "bg-blue-600",
        },
      ]
    : [];
  const total = segments.reduce((sum, segment) => sum + segment.amount, 0);

  const body = (
    <>
      {embedded ? null : <h2 className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">Live margin and cost breakdown</h2>}
      {hideInternal ? (
        <p className="mt-3 text-sm font-semibold text-slate-800">
          GC preview. Internal cost and profit are hidden, which is what a signed-out contractor can see.
        </p>
      ) : (
        <>
          <div
            className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100"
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
          <ul className="mt-3 flex flex-col gap-1.5 text-sm font-semibold text-slate-800">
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
