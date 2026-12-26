"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { applyGcMessage } from "@/app/actions/intake";
import { field, press, studioCard } from "@/app/components/ui";
import { SAMPLE_GC_TEXT } from "@/app/lib/parse-gc-message";

export function PasteMessage({ bidId, embedded = false }: { bidId: string; embedded?: boolean }) {
  const [open, setOpen] = useState(embedded);
  const [message, setMessage] = useState("");
  const [state, action] = useActionState(applyGcMessage, null);

  return (
    <section className={embedded ? "" : studioCard}>
      {embedded ? null : (
        <button
          type="button"
          aria-expanded={open}
          aria-controls="gc-message-panel"
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Paste GC message
          <span className="text-sm font-medium text-muted-foreground">{open ? "Hide" : "Open"}</span>
        </button>
      )}
      {open ? (
        <form id="gc-message-panel" action={action} className={embedded ? "flex flex-col gap-3" : "flex flex-col gap-3 border-t border-border px-4 py-4"}>
          <input type="hidden" name="bidId" value={bidId} />
          <label htmlFor="gc-message" className="text-sm font-semibold text-foreground">
            Sample revision note
          </label>
          <p className="text-sm text-muted-foreground">
            This parser reads the sample note: the living-room quantity, the removed door, and the closet ceiling line. It does not read an arbitrary email.
          </p>
          <textarea
            id="gc-message"
            name="message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={8}
            required
            className={`${field} min-h-32 py-2`}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMessage(SAMPLE_GC_TEXT)}
              className={`${press} inline-flex min-h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-semibold`}
            >
              Load sample GC text
            </button>
            <ApplyButton />
          </div>
          <p role="status" className={`min-h-6 text-sm ${state?.tone === "error" ? "font-medium text-destructive" : ""}`}>
            {state?.message ?? "Load the sample, then apply it. Other changes belong in Edit line."}
          </p>
        </form>
      ) : null}
    </section>
  );
}

function ApplyButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${press} inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-on-primary`}
    >
      {pending ? "Applying note…" : "Apply and price"}
    </button>
  );
}
