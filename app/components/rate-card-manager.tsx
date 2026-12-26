"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { Lock, Plus, Search } from "lucide-react";
import { deleteOwnedRate, saveOwnedRate } from "@/app/actions/rates";
import { Alert, Badge, buttonClass, cardClass, inputClass } from "@/app/components/design";
import { centsToDollarInput, dollarsToCents, formatCents, marginPercent } from "@/app/lib/money";
import type { RateItem } from "@/app/lib/oak-street";

type Draft = {
  id: string | null;
  task: string;
  unit: string;
  cost: string;
  sell: string;
};

const UNIT_FILTERS = [
  { id: "all", label: "All units" },
  { id: "sqft", label: "sq ft" },
  { id: "lnft", label: "lin ft" },
  { id: "each", label: "each" },
] as const;

const UNIT_ORDER = ["sqft", "lnft", "each"] as const;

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
  const [seenSave, setSeenSave] = useState(saveState);
  const [seenDelete, setSeenDelete] = useState(deleteState);
  const [query, setQuery] = useState("");
  const [unit, setUnit] = useState<(typeof UNIT_FILTERS)[number]["id"]>("all");

  if (saveState !== seenSave) {
    setSeenSave(saveState);
    if (saveState) {
      setNotice(saveState);
      if (saveState.tone === "status") setDraft(null);
    }
  }
  if (deleteState !== seenDelete) {
    setSeenDelete(deleteState);
    if (deleteState) setNotice(deleteState);
  }

  const unitsInUse = useMemo(() => new Set(items.map((item) => item.unit_label)).size, [items]);
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesQuery = !needle || item.task_name.toLowerCase().includes(needle);
      const matchesUnit = unit === "all" || item.unit_label === unit;
      return matchesQuery && matchesUnit;
    });
  }, [items, query, unit]);
  const groups = useMemo(() => groupByUnit(visible), [visible]);

  function startAdd() {
    setDraft({ id: null, task: "", unit: "sqft", cost: "", sell: "" });
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Rate card summary" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard label="Saved rates" value={String(items.length)} note={cardName ? cardName : "No card saved yet"} />
        <SummaryCard label="Units in use" value={String(unitsInUse)} note="sq ft, lin ft, and each" />
        <SummaryCard
          label="Trade"
          value={tradeName ?? "Painting"}
          note="Used the next time a line is priced"
        />
      </section>

      <Alert tone="info" title="Future pricing only">
        New jobs and Price the Gap use this card. Prices already saved on a job stay until you preview a reprice and confirm it. Private cost is not on the client link.
      </Alert>

      {notice ? (
        <Alert tone={notice.tone === "error" ? "error" : "success"} title={notice.tone === "error" ? "Rate card was not changed" : "Rate card updated"}>
          {notice.message}
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
            Search
            <span className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Work description"
                className={inputClass("pl-10 font-normal")}
              />
            </span>
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium sm:w-44">
            Unit
            <select value={unit} onChange={(event) => setUnit(event.target.value as (typeof UNIT_FILTERS)[number]["id"])} className={inputClass("font-normal")}>
              {UNIT_FILTERS.map((filter) => (
                <option key={filter.id} value={filter.id}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button type="button" className={`${buttonClass()} w-fit`} onClick={startAdd}>
          <Plus aria-hidden="true" className="size-4" />
          Add rate
        </button>
      </div>

      {draft ? <RateForm key={draft.id ?? "new"} draft={draft} action={saveAction} onCancel={() => setDraft(null)} /> : null}

      {items.length === 0 && !draft ? (
        <section className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-10">
          <h2 className="text-lg font-semibold">No rates yet</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Add the work you price often, such as interior wall paint or trim. Jobs you have already quoted keep the prices saved on them.
          </p>
          <button type="button" className={`${buttonClass()} mt-5`} onClick={startAdd}>
            <Plus aria-hidden="true" className="size-4" />
            Add rate
          </button>
        </section>
      ) : null}

      {items.length > 0 && visible.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-10">
          <h2 className="text-lg font-semibold">No matching rates</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Try another work description or unit. Saved rates were not changed.</p>
        </section>
      ) : null}

      {groups.map((group) => (
        <section key={group.unit} className="flex flex-col gap-3" aria-labelledby={`unit-${group.unit}`}>
          <div className="flex items-end justify-between gap-3">
            <h2 id={`unit-${group.unit}`} className="text-lg font-semibold tracking-tight">
              {unitHeading(group.unit)}
            </h2>
            <p className="text-sm text-muted-foreground">{group.items.length === 1 ? "1 rate" : `${group.items.length} rates`}</p>
          </div>
          <div className={`${cardClass("hidden overflow-hidden xl:block")}`}>
            <RateTable items={group.items} deleteAction={deleteAction} onEdit={setDraft} />
          </div>
          <ul className="grid grid-cols-1 gap-3 xl:hidden">
            {group.items.map((item) => (
              <li key={item.id}>
                <RateCard item={item} deleteAction={deleteAction} onEdit={setDraft} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function SummaryCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className={cardClass("px-5 py-5")}>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{note}</p>
    </article>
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
    <form action={action} className={cardClass("grid gap-4 p-5 sm:grid-cols-2 sm:p-6")}>
      {draft.id ? <input type="hidden" name="itemId" value={draft.id} /> : null}
      <div className="sm:col-span-2">
        <h2 className="text-lg font-semibold tracking-tight">{draft.id ? "Edit rate" : "New rate"}</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">Quoted jobs keep the prices already saved on them.</p>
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
          <option value="sqft">sq ft</option>
          <option value="lnft">lin ft</option>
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
    <table className="w-full border-collapse text-left text-sm">
      <caption className="sr-only">Standard rates. Private cost stays off the client quote.</caption>
      <thead>
        <tr className="border-b border-border bg-muted/50 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <th scope="col" className="px-5 py-3 font-semibold">Work</th>
          <th scope="col" className="px-5 py-3 font-semibold">Unit</th>
          <th scope="col" className="px-5 py-3 text-right font-semibold">Private cost</th>
          <th scope="col" className="px-5 py-3 text-right font-semibold">Client rate</th>
          <th scope="col" className="px-5 py-3 text-right font-semibold">Profit / unit</th>
          <th scope="col" className="px-5 py-3 text-right font-semibold">Margin</th>
          <th scope="col" className="px-5 py-3 text-right font-semibold">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => {
          const profit = item.unit_sell_cents - item.unit_cost_cents;
          return (
            <tr key={item.id} className="border-b border-border last:border-b-0 hover:bg-muted/30">
              <th scope="row" className="px-5 py-4 font-semibold text-foreground">{item.task_name}</th>
              <td className="px-5 py-4 text-muted-foreground">{unitName(item.unit_label)}</td>
              <td className="px-5 py-4 text-right tabular-nums">{formatCents(item.unit_cost_cents)}</td>
              <td className="px-5 py-4 text-right font-semibold tabular-nums">{formatCents(item.unit_sell_cents)}</td>
              <td className={`px-5 py-4 text-right font-semibold tabular-nums ${profit > 0 ? "text-success" : ""}`}>{formatCents(profit)}</td>
              <td className={`px-5 py-4 text-right font-semibold tabular-nums ${profit > 0 ? "text-success" : ""}`}>
                {marginPercent(item.unit_cost_cents, item.unit_sell_cents)}
              </td>
              <td className="px-5 py-4">
                <RowActions item={item} deleteAction={deleteAction} onEdit={onEdit} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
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
    <article className={cardClass("flex flex-col gap-4 px-4 py-4")}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold">{item.task_name}</h3>
        <Badge tone="draft">{unitName(item.unit_label)}</Badge>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Private cost</dt>
          <dd className="mt-1 font-medium tabular-nums">{formatCents(item.unit_cost_cents)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Client rate</dt>
          <dd className="mt-1 font-semibold tabular-nums">{formatCents(item.unit_sell_cents)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Profit / unit</dt>
          <dd className={`mt-1 font-semibold tabular-nums ${profit > 0 ? "text-success" : ""}`}>{formatCents(profit)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Margin</dt>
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

function groupByUnit(items: RateItem[]) {
  const known = UNIT_ORDER.map((unit) => ({ unit, items: items.filter((item) => item.unit_label === unit) })).filter(
    (group) => group.items.length > 0,
  );
  const extra = items.filter((item) => !UNIT_ORDER.includes(item.unit_label as (typeof UNIT_ORDER)[number]));
  if (extra.length === 0) return known;
  const extras = [...new Set(extra.map((item) => item.unit_label))].map((unit) => ({
    unit,
    items: extra.filter((item) => item.unit_label === unit),
  }));
  return [...known, ...extras];
}

function unitName(unit: string): string {
  if (unit === "sqft") return "sq ft";
  if (unit === "lnft") return "lin ft";
  return unit;
}

function unitHeading(unit: string): string {
  if (unit === "sqft") return "Square-foot work";
  if (unit === "lnft") return "Linear-foot work";
  if (unit === "each") return "Each / counted work";
  return unit;
}
