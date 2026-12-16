"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { field, press, studioCard } from "@/app/components/ui";
import { addScopeLine } from "@/app/actions/demo";

const CHIPS = [
  { label: "Closet ceiling touchup", quantity: "40", unit: "sqft" },
  { label: "Primer coat entry", quantity: "50", unit: "sqft" },
] as const;

export function AddScopeLine({ bidId, embedded = false }: { bidId: string; embedded?: boolean }) {
  const [state, action] = useActionState(addScopeLine, null);
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState("sqft");

  return (
    <form action={action} className={embedded ? "flex flex-col gap-3" : `${studioCard} flex flex-col gap-3 p-4`}>
      <input type="hidden" name="bidId" value={bidId} />
      {embedded ? null : (
        <div>
          <label htmlFor="gc-line" className="text-sm font-semibold">
            Add GC scope line
          </label>
          <p className="text-sm text-muted-foreground">Type what the GC added, then price the gap.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            className={`${press} inline-flex min-h-11 touch-manipulation items-center rounded-full border border-border bg-background px-3 text-sm font-medium`}
            onClick={() => {
              setDescription(chip.label);
              setQuantity(chip.quantity);
              setUnit(chip.unit);
            }}
          >
            {chip.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_6rem_auto]">
        <input
          id="gc-line"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
          placeholder="Hall walls, same finish as living room"
          aria-label="Scope line"
          className={`${field} min-w-0`}
        />
        <input
          aria-label="Quantity"
          name="quantity"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="any"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          required
          className={`${field} tabular-nums`}
        />
        <select
          aria-label="Unit"
          name="unit"
          value={unit}
          onChange={(event) => setUnit(event.target.value)}
          className={field}
        >
          <option value="sqft">sqft</option>
          <option value="lnft">lnft</option>
          <option value="each">each</option>
        </select>
        <AddButton />
      </div>
      <p
        role="status"
        aria-live="polite"
        className={`min-h-6 text-sm ${state?.tone === "error" ? "font-medium text-destructive" : ""}`}
      >
        {state?.message ?? ""}
      </p>
    </form>
  );
}

function AddButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${press} inline-flex min-h-11 touch-manipulation items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold whitespace-nowrap text-on-primary`}
    >
      {pending ? "Adding line…" : "Add line"}
    </button>
  );
}
