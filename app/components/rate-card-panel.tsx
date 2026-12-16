import { formatCents } from "@/app/lib/money";
import type { RateItem } from "@/app/lib/oak-street";

export function RateCardPanel({ items }: { items: RateItem[] }) {
  return (
    <details className="rounded-lg border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        View Riley&apos;s rate card
        <span className="text-sm font-medium text-muted-foreground">Unit cost and sell</span>
      </summary>
      <div className="overflow-x-auto border-t border-border">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">House painting rate card used by the matcher</caption>
          <thead>
            <tr className="text-sm text-muted-foreground">
              <th scope="col" className="px-4 py-3 font-medium">Task</th>
              <th scope="col" className="px-4 py-3 font-medium">Unit</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Cost</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">Sell</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-border">
                <th scope="row" className="px-4 py-3 font-medium">{item.task_name}</th>
                <td className="px-4 py-3">{item.unit_label}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCents(item.unit_cost_cents)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCents(item.unit_sell_cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
