"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { field, press } from "@/app/components/ui";
import { approveQuote } from "@/app/actions/approve";

export function ApproveForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(approveQuote, null);

  return (
    <form action={action} className="flex flex-col gap-2 rounded-md border border-dashed border-primary/40 bg-background p-3 print:break-inside-avoid">
      <input type="hidden" name="slug" value={slug} />
      <div>
        <label htmlFor="approver" className="text-sm font-semibold">
          GC acknowledge / approve revision
        </label>
        <p className="text-[13px] text-muted-foreground">
          This records a name on the share link. It does not verify identity or create a signed approval.
        </p>
      </div>
      <input
        id="approver"
        name="approver"
        required
        minLength={2}
        maxLength={80}
        autoComplete="name"
        placeholder="Mara Voss"
        className={field}
      />
      <ApproveButton />
      <p role="status" className={`min-h-6 text-sm ${state?.tone === "error" ? "font-medium text-destructive" : ""}`}>
        {state?.message ?? ""}
      </p>
    </form>
  );
}

function ApproveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${press} inline-flex min-h-11 w-fit items-center rounded-md border-2 border-dashed border-primary bg-primary px-4 text-sm font-semibold tracking-wide text-on-primary uppercase`}
    >
      {pending ? "Approving…" : "GC Acknowledge & Approve Revision"}
    </button>
  );
}
