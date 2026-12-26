"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { addPrimerExample, saveRateItem } from "@/app/actions/rates";
import { studioCard } from "@/app/components/ui";
import { centsToDollarInput, dollarsToCents, marginPercent } from "@/app/lib/money";
import type { RateItem } from "@/app/lib/oak-street";

export function RateCardEditor({ bidId, items, embedded = false }: { bidId: string; items: RateItem[]; embedded?: boolean }) {
  const [state, action] = useActionState(saveRateItem, null);
  const [primerState, primerAction] = useActionState(addPrimerExample, null);
  const message = state?.message ?? primerState?.message ?? "";
  const tone = state?.tone ?? primerState?.tone;

  return (
    <section className={embedded ? "overflow-x-hidden" : `${studioCard} overflow-x-hidden`}>
      <div className={embedded ? "pb-3" : "flex flex-col gap-1 px-4 py-3"}>
        {embedded ? null : <h2 className="text-[11px] font-bold tracking-wider text-muted-foreground uppercase">Rate card studio</h2>}
        <p className="text-sm font-semibold text-foreground">
          Your private rates. Saving a rate does not change a price already on a quote.
        </p>
      </div>
      <div className={embedded ? "overflow-x-hidden" : "overflow-x-hidden border-t border-border px-3 py-3"}>
        <div className="flex min-w-0 flex-col gap-3">
          {items.map((item) => (
            <RateRow key={item.id} bidId={bidId} item={item} action={action} />
          ))}
          <RateRow key="new" bidId={bidId} item={null} action={action} />
        </div>
        <form action={primerAction} className="mt-3">
          <input type="hidden" name="bidId" value={bidId} />
          <PrimerButton />
        </form>
        <p role="status" className={`mt-2 min-h-6 text-sm ${tone === "error" ? "font-medium text-destructive" : ""}`}>
          {message}
        </p>
      </div>
    </section>
  );
}

const compactField =
  "h-11 w-full min-w-0 rounded-md border border-border bg-card px-1.5 font-mono text-xs text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function RateRow({
  bidId,
  item,
  action,
}: {
  bidId: string;
  item: RateItem | null;
  action: (payload: FormData) => void;
}) {
  const [task, setTask] = useState(item?.task_name ?? "");
  const [unit, setUnit] = useState(item?.unit_label ?? "sqft");
  const [cost, setCost] = useState(item ? centsToDollarInput(item.unit_cost_cents) : "");
  const [sell, setSell] = useState(item ? centsToDollarInput(item.unit_sell_cents) : "");
  const costCents = dollarsToCents(cost);
  const sellCents = dollarsToCents(sell);
  const margin = costCents === null || sellCents === null ? "—" : marginPercent(costCents, sellCents);

  return (
    <form action={action} className="flex min-w-0 flex-col gap-1.5">
      <input type="hidden" name="bidId" value={bidId} />
      {item ? <input type="hidden" name="itemId" value={item.id} /> : null}
      <div className="flex min-w-0 items-center gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">{item ? "Task" : "New task"}</span>
          <input
            name="task"
            value={task}
            onChange={(event) => setTask(event.target.value)}
            required
            maxLength={80}
            placeholder={item ? "Task" : "New task"}
            aria-label={item ? "Task" : "New task"}
            className={compactField}
          />
        </label>
        <p className="inline-flex h-11 shrink-0 items-center rounded-full bg-muted px-2.5 font-mono text-xs font-bold text-foreground">
          {margin}
        </p>
      </div>
      <div className="grid min-w-0 grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-1.5">
        <label className="min-w-0">
          <span className="sr-only">Unit</span>
          <select name="unit" value={unit} onChange={(event) => setUnit(event.target.value)} aria-label="Unit" className={compactField}>
            <option value="sqft">sqft</option>
            <option value="lnft">lnft</option>
            <option value="each">each</option>
          </select>
        </label>
        <label className="min-w-0">
          <span className="sr-only">Cost</span>
          <input
            name="cost"
            inputMode="decimal"
            value={cost}
            onChange={(event) => setCost(event.target.value)}
            required
            placeholder="0.45"
            aria-label="Cost"
            className={compactField}
          />
        </label>
        <label className="min-w-0">
          <span className="sr-only">Sell</span>
          <input
            name="sell"
            inputMode="decimal"
            value={sell}
            onChange={(event) => setSell(event.target.value)}
            required
            placeholder="0.95"
            aria-label="Sell"
            className={compactField}
          />
        </label>
        <SaveButton label={item ? "Save" : "Add"} />
      </div>
    </form>
  );
}

function SaveButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-brand px-3 text-sm font-semibold whitespace-nowrap text-white hover:bg-brand-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

function PrimerButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-border bg-card px-4 text-sm font-semibold hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? "Adding primer coat…" : "Add primer coat — $0.45 / $0.95"}
    </button>
  );
}
