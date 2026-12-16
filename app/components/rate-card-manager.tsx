"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Lock, Plus } from "lucide-react";
import { deleteOwnedRate, saveOwnedRate } from "@/app/actions/rates";
import { Alert, EmptyState, buttonClass, cardClass, inputClass } from "@/app/components/design";
import { centsToDollarInput, dollarsToCents, formatCents, marginPercent } from "@/app/lib/money";
import type { RateItem } from "@/app/lib/oak-street";

type Draft = {
  id: string | null;
  task: string;
  unit: string;
  cost: string;
  sell: string;
};

export function RateCardManager({
  cardName,
  tradeName,
  items,
}: {
  cardName: string | null;
  tradeName: string | null;
  items: RateItem[];
}) {
  const [saveState, saveAction] = useActionState(saveOwnedRate, null);
  const [deleteState, deleteAction] = useActionState(deleteOwnedRate, null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<{ tone: "status" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!saveState) return;
    setNotice(saveState);
    if (saveState.tone === "status") setDraft(null);
  }, [saveState]);

  useEffect(() => {
    if (deleteState) setNotice(deleteState);
  }, [deleteState]);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Rate card</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Standard rates for the next line you price. A change here does not change a price already on a quote.
          </p>
          {cardName ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {tradeName ? `${tradeName} · ` : ""}
              {cardName}
              {items.length === 1 ? " · 1 rate" : ` · ${items.length} rates`}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className={`${buttonClass()} w-fit`}
          onClick={() => setDraft({ id: null, task: "", unit: "sqft", cost: "", sell: "" })}
        >
          <Plus aria-hidden="true" className="size-4" />
          Add rate
        </button>
      </header>

      <Alert tone="info" title="Future pricing only">
        New jobs and Price the Gap use this card. Prices already saved on a job stay until you preview a reprice and confirm it.
      </Alert>

      {notice ? (
        <Alert tone={notice.tone === "error" ? "error" : "success"} title={notice.tone === "error" ? "Rate card was not changed" : "Rate card updated"}>
          {notice.message}
        </Alert>
      ) : null}

      {draft ? <RateForm key={draft.id ?? "new"} draft={draft} action={saveAction} onCancel={() => setDraft(null)} /> : null}

      {items.length === 0 && !draft ? (
        <EmptyState title="No rates yet">
          Add the work you price often. Jobs you have already quoted keep the prices saved on them.
        </EmptyState>
      ) : null}

      {items.length > 0 ? (
        <>
          <div className="hidden lg:block">
            <RateTable items={items} deleteAction={deleteAction} onEdit={setDraft} />
          </div>
          <ul className="flex flex-col gap-3 lg:hidden">
            {items.map((item) => (
              <li key={item.id}>
                <RateCard item={item} deleteAction={deleteAction} onEdit={setDraft} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function RateForm({
  draft,
  action,
  onCancel,
}: {
  draft: Draft;
  action: (payload: FormData) => void;
  onCancel: () => void;
}) {
  const [task, setTask] = useState(draft.task);
  const [unit, setUnit] = useState(draft.unit);
  const [cost, setCost] = useState(draft.cost);
  const [sell, setSell] = useState(draft.sell);
  const costCents = dollarsToCents(cost);
  const sellCents = dollarsToCents(sell);
  const profit = costCents === null || sellCents === null ? null : sellCents - costCents;

  return (
    <form action={action} className={cardClass("grid gap-4 p-4 sm:grid-cols-2")}>
      {draft.id ? <input type="hidden" name="itemId" value={draft.id} /> : null}
      <div className="sm:col-span-2">
        <h2 className="text-base font-semibold">{draft.id ? "Edit rate" : "New rate"}</h2>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2" htmlFor="rate-task">
        Work description
        <input
          id="rate-task"
          name="task"
          value={task}
          onChange={(event) => setTask(event.target.value)}
          required
          minLength={2}
          maxLength={80}
          className={inputClass()}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="rate-unit">
        Unit
        <select id="rate-unit" name="unit" value={unit} onChange={(event) => setUnit(event.target.value)} className={inputClass()}>
          <option value="sqft">sqft</option>
          <option value="lnft">lnft</option>
          <option value="each">each</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <p className="text-sm">
          <span className="block font-medium text-muted-foreground">Profit / unit</span>
          <span className={`mt-1 block text-base font-semibold tabular-nums ${profit !== null && profit > 0 ? "text-success" : "text-foreground"}`}>
            {profit === null ? "—" : formatCents(profit)}
          </span>
        </p>
        <p className="text-sm">
          <span className="block font-medium text-muted-foreground">Margin</span>
          <span className={`mt-1 block text-base font-semibold tabular-nums ${profit !== null && profit > 0 ? "text-success" : "text-foreground"}`}>
            {costCents === null || sellCents === null ? "—" : marginPercent(costCents, sellCents)}
          </span>
        </p>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="rate-cost">
        <span className="inline-flex items-center gap-1.5">
          <Lock aria-hidden="true" className="size-3.5" />
          Private cost
        </span>
        <input
          id="rate-cost"
          name="cost"
          inputMode="decimal"
          value={cost}
          onChange={(event) => setCost(event.target.value)}
          required
          placeholder="0.85"
          className={inputClass()}
        />
        <span className="text-xs font-normal text-muted-foreground">Only on this account. Not on the client link.</span>
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="rate-sell">
        Client rate
        <input
          id="rate-sell"
          name="sell"
          inputMode="decimal"
          value={sell}
          onChange={(event) => setSell(event.target.value)}
          required
          placeholder="1.70"
          className={inputClass()}
        />
        <span className="text-xs font-normal text-muted-foreground">The selling rate used when this work is priced later.</span>
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <SaveRateButton label={draft.id ? "Save changes" : "Save rate"} />
        <button type="button" className={buttonClass("secondary")} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function RateTable({
  items,
  deleteAction,
  onEdit,
}: {
  items: RateItem[];
  deleteAction: (payload: FormData) => void;
  onEdit: (draft: Draft) => void;
}) {
  return (
    <div className={cardClass("overflow-hidden")}>
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">Standard rates. Private cost stays off the client quote.</caption>
        <thead>
          <tr className="border-b border-border text-muted-foreground">
            <th scope="col" className="px-4 py-3 font-medium">Work</th>
            <th scope="col" className="px-4 py-3 font-medium">Unit</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Private cost</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Client rate</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Profit / unit</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Margin</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const profit = item.unit_sell_cents - item.unit_cost_cents;
            return (
              <tr key={item.id} className="border-b border-border last:border-b-0">
                <th scope="row" className="px-4 py-3 font-medium text-foreground">{item.task_name}</th>
                <td className="px-4 py-3">{item.unit_label}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatCents(item.unit_cost_cents)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCents(item.unit_sell_cents)}</td>
                <td className={`px-4 py-3 text-right font-semibold tabular-nums ${profit > 0 ? "text-success" : ""}`}>{formatCents(profit)}</td>
                <td className={`px-4 py-3 text-right font-semibold tabular-nums ${profit > 0 ? "text-success" : ""}`}>
                  {marginPercent(item.unit_cost_cents, item.unit_sell_cents)}
                </td>
                <td className="px-4 py-3">
                  <RowActions item={item} deleteAction={deleteAction} onEdit={onEdit} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RateCard({
  item,
  deleteAction,
  onEdit,
}: {
  item: RateItem;
  deleteAction: (payload: FormData) => void;
  onEdit: (draft: Draft) => void;
}) {
  const profit = item.unit_sell_cents - item.unit_cost_cents;
  return (
    <article className={cardClass("flex flex-col gap-3 p-4")}>
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold">{item.task_name}</h2>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">{item.unit_label}</span>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Private cost</dt>
          <dd className="mt-1 font-medium tabular-nums">{formatCents(item.unit_cost_cents)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Client rate</dt>
          <dd className="mt-1 font-semibold tabular-nums">{formatCents(item.unit_sell_cents)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Profit / unit</dt>
          <dd className={`mt-1 font-semibold tabular-nums ${profit > 0 ? "text-success" : ""}`}>{formatCents(profit)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Margin</dt>
          <dd className={`mt-1 font-semibold tabular-nums ${profit > 0 ? "text-success" : ""}`}>
            {marginPercent(item.unit_cost_cents, item.unit_sell_cents)}
          </dd>
        </div>
      </dl>
      <RowActions item={item} deleteAction={deleteAction} onEdit={onEdit} />
    </article>
  );
}

function RowActions({
  item,
  deleteAction,
  onEdit,
}: {
  item: RateItem;
  deleteAction: (payload: FormData) => void;
  onEdit: (draft: Draft) => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        className={buttonClass("secondary")}
        onClick={() =>
          onEdit({
            id: item.id,
            task: item.task_name,
            unit: item.unit_label,
            cost: centsToDollarInput(item.unit_cost_cents),
            sell: centsToDollarInput(item.unit_sell_cents),
          })
        }
      >
        Edit
      </button>
      <form
        action={deleteAction}
        onSubmit={(event) => {
          const ok = window.confirm(`Remove “${item.task_name}”? Quoted jobs keep the prices already saved on them.`);
          if (!ok) event.preventDefault();
        }}
      >
        <input type="hidden" name="itemId" value={item.id} />
        <DeleteButton />
      </form>
    </div>
  );
}

function SaveRateButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass()}>
      {pending ? "Saving…" : label}
    </button>
  );
}

function DeleteButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass("secondary")}>
      {pending ? "Removing…" : "Delete"}
    </button>
  );
}
