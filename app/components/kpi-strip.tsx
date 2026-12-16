import { Lock } from "lucide-react";
import { formatCents, signedCents } from "@/app/lib/money";
import { studioCard } from "@/app/components/ui";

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
    <section aria-label="Job totals" className="grid grid-cols-1 gap-5 md:grid-cols-3">
      <article className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-sm font-medium text-slate-500">Client Quote Total</h2>
        <p className="mt-3 text-3xl font-semibold text-slate-900 tabular-nums">{figures.priced ? formatCents(sell) : "—"}</p>
        <p className="mt-2 text-sm text-slate-500 tabular-nums">
          {estimateOnly ? (figures.priced ? "Original estimate" : "Needs a rate before this estimate is complete") : figures.sellDelta === null ? "Not priced yet" : `${signedCents(figures.sellDelta)} vs revision 1`}
        </p>
      </article>
      {hideInternal ? (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600 md:col-span-2">
          This is the client view. Your costs and profit stay hidden.
        </p>
      ) : (
        <>
          <article className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-medium text-slate-500">Your Private Cost</h2>
            <p className="mt-3 text-3xl font-semibold text-slate-900 tabular-nums">{figures.priced ? formatCents(cost) : "—"}</p>
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-500">
              <button
                type="button"
                className="group relative inline-flex items-center gap-1.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                aria-describedby="cost-lock-tip"
              >
                <Lock aria-hidden="true" className="size-3.5" />
                Hidden from GC
                <span
                  id="cost-lock-tip"
                  role="tooltip"
                  className="absolute top-full left-0 z-20 mt-2 hidden w-64 rounded-md bg-slate-900 px-3 py-2 text-left text-xs font-medium text-white group-hover:block group-focus:block"
                >
                  Your internal labor & material costs are blocked at the database level and never sent to the client link.
                </span>
              </button>
            </p>
          </article>
          <article className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-sm font-medium text-slate-500">Net Job Profit</h2>
            <p className="mt-3 text-3xl font-semibold text-slate-900 tabular-nums">
              {figures.profit === null ? "—" : formatCents(figures.profit)}
              {figures.margin === null ? null : (
                <span className="ml-2 text-lg font-semibold text-emerald-600">· {figures.margin.toFixed(1)}%</span>
              )}
            </p>
            <p className="mt-2 text-sm text-slate-500">After your private cost</p>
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
    <section aria-label="Margin breakdown" className={`${studioCard} p-4`}>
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
