"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { confirmReprice, previewReprice, setManualPrice, type RepricePreview } from "@/app/actions/pricing";
import { updateScopeLine } from "@/app/actions/scope";
import { Alert, Badge, EmptyState, buttonClass, cardClass, inputClass } from "@/app/components/design";
import { formatCents } from "@/app/lib/money";
import type { LineRow, MatchMethod } from "@/app/lib/oak-street";

export function PricingPanel({
  bidId,
  lines,
  previousLines = [],
}: {
  bidId: string;
  lines: LineRow[];
  previousLines?: LineRow[];
}) {
  const quoted = lines.filter((line) => line.line_sell_cents !== null && line.line_cost_cents !== null);
  const open = lines.filter((line) => line.line_sell_cents === null || line.line_cost_cents === null);
  const carriedOpen = open.filter((line) => keepsLastQuotedPrice(line, previousLines));
  const matchOpen = open.filter((line) => !keepsLastQuotedPrice(line, previousLines));
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [preview, previewAction] = useActionState(previewReprice, null);
  const [confirmed, confirmAction] = useActionState(confirmReprice, null);

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  return (
    <section className={cardClass("overflow-hidden")} aria-labelledby="pricing-heading">
      <div className="px-4 py-5 sm:px-5">
        <h2 id="pricing-heading" className="text-lg font-semibold tracking-tight">Line pricing</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
          {open.length === 0
            ? `${quoted.length} priced. Saving a quantity keeps the quoted unit price. A reprice changes a price only after you confirm it.`
            : `${quoted.length} priced · ${carriedOpen.length} will keep the last quoted price · ${matchOpen.length} ${matchOpen.length === 1 ? "needs a match" : "need a match"}. Saving a quantity keeps the quoted unit price. A reprice changes a price only after you confirm it.`}
        </p>
      </div>
      {lines.length === 0 ? (
        <div className="px-4 pb-5 sm:px-5">
          <EmptyState title="No scope lines yet">Add the rooms or surfaces the client asked you to paint. Each line stays unpriced until a rate matches or you enter a price.</EmptyState>
        </div>
      ) : (
        <ul>
          <li className="hidden grid-cols-[minmax(0,1.4fr)_6.5rem_7rem_7rem_7.5rem_7.5rem_auto] gap-3 border-y border-border bg-muted/50 px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase xl:grid">
            <span>Scope</span>
            <span>Qty</span>
            <span>Cost</span>
            <span>Client</span>
            <span>Line total</span>
            <span>Profit</span>
            <span className="text-right">Actions</span>
          </li>
          {lines.map((line) => {
            const ready = line.line_sell_cents !== null && line.line_cost_cents !== null;
            const carried = !ready && keepsLastQuotedPrice(line, previousLines);
            const profit = ready ? line.line_sell_cents! - line.line_cost_cents! : null;
            const openEditor = editing === line.id;
            return (
              <li key={line.id} className="border-b border-border px-4 py-4 last:border-0 sm:px-5">
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.4fr)_6.5rem_7rem_7rem_7.5rem_7.5rem_auto] xl:items-center">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{line.description}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{matchLabel(line.match_method, ready, carried)} · {ready ? "Ready to send" : "Unpriced"}</p>
                  </div>
                  <p className="text-sm tabular-nums">
                    <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:hidden">Qty</span>
                    {formatQty(line.quantity)} {line.unit_label}
                  </p>
                  <p className="text-sm tabular-nums">
                    <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:hidden">Cost</span>
                    {formatCents(line.unit_cost_cents)}
                  </p>
                  <p className="text-sm tabular-nums">
                    <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:hidden">Client</span>
                    {formatCents(line.unit_sell_cents)}
                  </p>
                  <p className="text-sm font-semibold tabular-nums">
                    <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:hidden">Line total</span>
                    {formatCents(line.line_sell_cents)}
                  </p>
                  <p className="text-sm">
                    <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase xl:hidden">Profit</span>
                    {profit === null ? <span className="text-muted-foreground">—</span> : <span className="font-semibold text-success tabular-nums">{formatCents(profit)}</span>}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 xl:justify-end">
                    <Badge tone={ready ? "priced" : "pending"}>{ready ? "Priced" : carried ? "Keeps last price" : "Needs a match"}</Badge>
                    <button
                      type="button"
                      className={buttonClass("ghost")}
                      aria-expanded={openEditor}
                      onClick={() => setEditing(openEditor ? null : line.id)}
                    >
                      {openEditor ? "Close" : ready ? "Edit" : "Set price"}
                    </button>
                  </div>
                </div>
                {ready ? (
                  <label className="mt-2 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4" checked={selected.includes(line.id)} onChange={() => toggle(line.id)} />
                    Reprice this line from the current rate card
                  </label>
                ) : null}
                {openEditor && ready ? (
                  <LineEditor key={`${line.id}-${line.quantity}-${line.unit_label}-${line.description}`} bidId={bidId} line={line} onCancel={() => setEditing(null)} />
                ) : null}
                {openEditor && !ready ? <ManualPrice bidId={bidId} lineId={line.id} onCancel={() => setEditing(null)} /> : null}
              </li>
            );
          })}
        </ul>
      )}
      <div className="px-4 pb-5 sm:px-5">
      {quoted.length > 0 ? (
        <div className="mt-4 flex flex-col gap-3">
          <p className="text-sm leading-6 text-muted-foreground">Select the lines you want to reprice, preview the new numbers, then confirm. Other quoted prices stay as they are.</p>
          <div className="flex flex-wrap gap-2">
            <form action={previewAction}>
              <input type="hidden" name="bidId" value={bidId} />
              {selected.map((id) => (
                <input key={id} type="hidden" name="lineId" value={id} />
              ))}
              <PanelButton idle="Preview reprice" busy="Previewing…" variant="secondary" />
            </form>
            <form action={confirmAction}>
              <input type="hidden" name="bidId" value={bidId} />
              {selected.map((id) => (
                <input key={`confirm-${id}`} type="hidden" name="lineId" value={id} />
              ))}
              <PanelButton idle="Confirm reprice" busy="Saving…" />
            </form>
          </div>
        </div>
      ) : null}
      <PreviewResult preview={preview} />
      {confirmed?.message ? (
        <div className="mt-3">
          <Alert tone={confirmed.tone === "error" ? "error" : "success"} title={confirmed.message} />
        </div>
      ) : (
        <p className="mt-3 min-h-5" aria-live="polite" />
      )}
      </div>
    </section>
  );
}

function keepsLastQuotedPrice(line: LineRow, previousLines: LineRow[]): boolean {
  return previousLines.some((item) => item.line_key === line.line_key);
}

function matchLabel(method: MatchMethod | null, ready: boolean, carried: boolean): string {
  if (!ready) return carried ? "Will keep the last quoted price" : "Needs a match";
  if (method === "manual") return "Entered by you";
  if (method === "carry") return "Kept from the last quote";
  return "Matched your rate card";
}

function formatQty(value: number | string): string {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return String(value);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(number);
}

function LineEditor({ bidId, line, onCancel }: { bidId: string; line: LineRow; onCancel: () => void }) {
  const [state, action] = useActionState(updateScopeLine, null);
  const unit = ["sqft", "lnft", "each"].includes(line.unit_label) ? line.unit_label : "sqft";
  return (
    <form action={action} className="mt-4 grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
      <input type="hidden" name="bidId" value={bidId} />
      <input type="hidden" name="lineId" value={line.id} />
      <label className="flex flex-col gap-1 text-sm font-medium sm:col-span-2">
        Scope description
        <input name="description" required minLength={2} maxLength={160} defaultValue={line.description} className={inputClass("font-normal")} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Quantity
        <input name="quantity" type="number" min="0.01" max="100000" step="any" required defaultValue={String(line.quantity)} className={inputClass("font-normal tabular-nums")} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Unit
        <select name="unit" defaultValue={unit} className={inputClass("font-normal")}>
          <option value="sqft">sqft</option>
          <option value="lnft">lnft</option>
          <option value="each">each</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <PanelButton idle="Save" busy="Saving…" variant="secondary" />
        <button type="button" className={buttonClass("ghost")} onClick={onCancel}>
          Cancel
        </button>
      </div>
      <div className="sm:col-span-2">
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Saving keeps the quoted unit price. The line total uses the new quantity. Repricing is a separate confirmation.</p>
        {state?.message ? (
          <div className="mt-2">
            <Alert tone={state.tone === "error" ? "error" : "success"} title={state.message} />
          </div>
        ) : null}
      </div>
    </form>
  );
}

function ManualPrice({ bidId, lineId, onCancel }: { bidId: string; lineId: string; onCancel: () => void }) {
  const [state, action] = useActionState(setManualPrice, null);
  return (
    <form action={action} className="mt-4 grid gap-3 border-t border-border pt-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="bidId" value={bidId} />
      <input type="hidden" name="lineId" value={lineId} />
      <label className="flex flex-col gap-1 text-sm font-medium">
        Your cost
        <input name="cost" type="number" min="0" step="0.01" required placeholder="0.85" className={inputClass("font-normal tabular-nums")} aria-label="Manual cost" />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        Client price
        <input name="sell" type="number" min="0" step="0.01" required placeholder="1.70" className={inputClass("font-normal tabular-nums")} aria-label="Manual sell price" />
      </label>
      <div className="flex flex-wrap gap-2">
        <PanelButton idle="Save" busy="Saving…" />
        <button type="button" className={buttonClass("ghost")} onClick={onCancel}>
          Cancel
        </button>
      </div>
      <div className="sm:col-span-3">
        {state?.message ? (
          <Alert tone={state.tone === "error" ? "error" : "success"} title={state.message} />
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">No rate matched this line. Enter both a cost and a client price, or leave it unpriced.</p>
        )}
      </div>
    </form>
  );
}

function PreviewResult({ preview }: { preview: RepricePreview | null }) {
  if (!preview) return null;
  const rows = preview.lines.filter((line) => line.state !== "skipped");
  return (
    <div className="mt-4 rounded-xl border border-border bg-muted/50 p-4">
      <p className={`text-sm font-semibold ${preview.tone === "error" ? "text-danger-fg" : "text-foreground"}`}>{preview.message}</p>
      {rows.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {rows.map((line) => (
            <li key={line.id} className="rounded-lg bg-card px-3 py-2">
              <p className="font-medium">{line.description}</p>
              <p className="text-muted-foreground">
                {label(line.state)}. Client price {formatCents(line.currentSell)} to {formatCents(line.nextSell)}. Private cost {formatCents(line.currentCost)} to {formatCents(line.nextCost)}.
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-sm text-foreground">
        Quote {moneyPair(preview.before)} to {moneyPair(preview.after)}. Confirm reprice to save this. Closing the page leaves the quote unchanged.
      </p>
    </div>
  );
}

function moneyPair(money: RepricePreview["before"]): string {
  if (money.sell === null || money.cost === null || money.profit === null) return "incomplete";
  const margin = money.margin === null ? "—" : `${money.margin.toFixed(1)}%`;
  return `${formatCents(money.sell)} client, ${formatCents(money.cost)} private cost, ${formatCents(money.profit)} profit, ${margin} margin`;
}

function label(state: string): string {
  if (state === "ready") return "Will change";
  if (state === "unchanged") return "Same price";
  return "No current rate";
}

function PanelButton({ idle, busy, variant = "primary" }: { idle: string; busy: string; variant?: "primary" | "secondary" }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant)}>
      {pending ? busy : idle}
    </button>
  );
}
