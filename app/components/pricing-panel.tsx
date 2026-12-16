"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { confirmReprice, previewReprice, setManualPrice, type RepricePreview } from "@/app/actions/pricing";
import { updateScopeLine } from "@/app/actions/scope";
import { field, press } from "@/app/components/ui";
import { formatCents } from "@/app/lib/money";
import type { LineRow } from "@/app/lib/oak-street";

export function PricingPanel({ bidId, lines }: { bidId: string; lines: LineRow[] }) {
  const quoted = lines.filter((line) => line.line_sell_cents !== null && line.line_cost_cents !== null);
  const open = lines.filter((line) => line.line_sell_cents === null || line.line_cost_cents === null);
  const [selected, setSelected] = useState<string[]>([]);
  const [preview, previewAction] = useActionState(previewReprice, null);
  const [confirmed, confirmAction] = useActionState(confirmReprice, null);

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white px-6 py-5">
      <h2 className="text-sm font-semibold text-slate-900">Line pricing</h2>
      <p className="mt-1 text-sm text-slate-600">
        {quoted.length} ready · {open.length} {open.length === 1 ? "needs a rate" : "need a rate"}. Quoted prices stay put until you confirm a reprice.
      </p>
      <ul className="mt-4 flex flex-col gap-3">
        {lines.map((line) => {
          const ready = line.line_sell_cents !== null && line.line_cost_cents !== null;
          return (
            <li key={line.id} className="rounded-lg border border-slate-200 px-3 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">{line.description}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ready ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                  {ready ? "Ready" : "Needs a rate"}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {String(line.quantity)} {line.unit_label}
                {ready ? ` · Sell ${formatCents(line.line_sell_cents)} · Cost ${formatCents(line.line_cost_cents)}` : ""}
              </p>
              <LineEditor key={`${line.id}-${line.quantity}-${line.unit_label}-${line.description}`} bidId={bidId} line={line} />
              {ready ? (
                <label className="mt-2 inline-flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={selected.includes(line.id)} onChange={() => toggle(line.id)} />
                  Reprice this line from the current rate card
                </label>
              ) : (
                <ManualPrice bidId={bidId} lineId={line.id} />
              )}
            </li>
          );
        })}
      </ul>
      {quoted.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <form action={previewAction}>
            <input type="hidden" name="bidId" value={bidId} />
            {selected.map((id) => (
              <input key={id} type="hidden" name="lineId" value={id} />
            ))}
            <PanelButton idle="Preview reprice" busy="Previewing…" />
          </form>
          <form action={confirmAction}>
            <input type="hidden" name="bidId" value={bidId} />
            {selected.map((id) => (
              <input key={`confirm-${id}`} type="hidden" name="lineId" value={id} />
            ))}
            <PanelButton idle="Confirm reprice" busy="Saving…" />
          </form>
        </div>
      ) : null}
      <PreviewResult preview={preview} />
      <p role="status" className={`mt-2 min-h-5 text-sm ${confirmed?.tone === "error" ? "font-medium text-red-600" : "text-slate-700"}`}>
        {confirmed?.message ?? ""}
      </p>
    </section>
  );
}

function LineEditor({ bidId, line }: { bidId: string; line: LineRow }) {
  const [state, action] = useActionState(updateScopeLine, null);
  const unit = ["sqft", "lnft", "each"].includes(line.unit_label) ? line.unit_label : "sqft";
  return (
    <form action={action} className="mt-3 grid gap-2 sm:grid-cols-2">
      <input type="hidden" name="bidId" value={bidId} />
      <input type="hidden" name="lineId" value={line.id} />
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700 sm:col-span-2">
        Edit line
        <input name="description" required minLength={2} maxLength={160} defaultValue={line.description} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
        Quantity
        <input name="quantity" type="number" min="0.01" max="100000" step="any" required defaultValue={String(line.quantity)} className={field} />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
        Unit
        <select name="unit" defaultValue={unit} className={field}>
          <option value="sqft">sqft</option>
          <option value="lnft">lnft</option>
          <option value="each">each</option>
        </select>
      </label>
      <div className="sm:col-span-2">
        <PanelButton idle="Save line" busy="Saving…" />
        <p className="mt-1 text-xs text-slate-500">Saving keeps the quoted unit price. The line total uses the new quantity. Confirm reprice is a separate step.</p>
        <p className={`text-sm ${state?.tone === "error" ? "font-medium text-red-600" : "text-slate-600"}`}>{state?.message ?? ""}</p>
      </div>
    </form>
  );
}

function ManualPrice({ bidId, lineId }: { bidId: string; lineId: string }) {
  const [state, action] = useActionState(setManualPrice, null);
  return (
    <form action={action} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="bidId" value={bidId} />
      <input type="hidden" name="lineId" value={lineId} />
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
        Your cost
        <input name="cost" type="number" min="0" step="0.01" required className={field} aria-label="Manual cost" />
      </label>
      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
        Client price
        <input name="sell" type="number" min="0" step="0.01" required className={field} aria-label="Manual sell price" />
      </label>
      <PanelButton idle="Set price" busy="Saving…" />
      <p className={`sm:col-span-3 text-sm ${state?.tone === "error" ? "font-medium text-red-600" : "text-slate-600"}`}>{state?.message ?? "No rate matched this line. Enter both prices yourself."}</p>
    </form>
  );
}

function PreviewResult({ preview }: { preview: RepricePreview | null }) {
  if (!preview) return null;
  const rows = preview.lines.filter((line) => line.state !== "skipped");
  return (
    <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className={`text-sm ${preview.tone === "error" ? "font-medium text-red-600" : "text-slate-800"}`}>{preview.message}</p>
      {rows.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-1 text-sm text-slate-700">
          {rows.map((line) => (
            <li key={line.id}>
              {line.description}: {label(line.state)} · sell {formatCents(line.currentSell)} → {formatCents(line.nextSell)} · cost {formatCents(line.currentCost)} → {formatCents(line.nextCost)}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-2 text-sm text-slate-800">
        Quote {moneyPair(preview.before)} → {moneyPair(preview.after)}
      </p>
    </div>
  );
}

function moneyPair(money: RepricePreview["before"]): string {
  if (money.sell === null || money.cost === null || money.profit === null) return "incomplete";
  const margin = money.margin === null ? "—" : `${money.margin.toFixed(1)}%`;
  return `sell ${formatCents(money.sell)}, cost ${formatCents(money.cost)}, profit ${formatCents(money.profit)}, margin ${margin}`;
}

function label(state: string): string {
  if (state === "ready") return "will change";
  if (state === "unchanged") return "same price";
  return "no current rate";
}

function PanelButton({ idle, busy }: { idle: string; busy: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${press} inline-flex h-11 items-center rounded-md bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60`}>
      {pending ? busy : idle}
    </button>
  );
}
