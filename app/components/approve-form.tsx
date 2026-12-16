"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass, inputClass } from "@/app/components/design";
import { approveQuote } from "@/app/actions/approve";

export function ApproveForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(approveQuote, null);

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="slug" value={slug} />
      <div>
        <label htmlFor="approver" className="text-sm font-semibold text-foreground">
          Acknowledgement
        </label>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Entering a name records it on this share link. It does not verify identity, and it is not a signed or binding approval.
        </p>
      </div>
      <input
        id="approver"
        name="approver"
        required
        minLength={2}
        maxLength={80}
        autoComplete="name"
        placeholder="Name"
        className={inputClass()}
      />
      <ApproveButton />
      <p role="status" className={`min-h-6 text-sm leading-6 ${state?.tone === "error" ? "font-medium text-danger-fg" : "text-foreground"}`}>
        {state?.message ?? ""}
      </p>
    </form>
  );
}

function ApproveButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${buttonClass()} w-fit`}>
      {pending ? "Recording…" : "Record acknowledgement"}
    </button>
  );
}
