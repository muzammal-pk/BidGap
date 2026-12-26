"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { deleteOwnedJob } from "@/app/actions/jobs";
import { buttonClass, cardClass } from "@/app/components/design";

export function DeleteJobButton({
  bidId,
  projectName,
  afterDelete = "stay",
}: {
  bidId: string;
  projectName: string;
  afterDelete?: "stay" | "jobs";
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(deleteOwnedJob, null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function closeDialog() {
    setOpen(false);
    openerRef.current?.focus();
  }

  return (
    <div className="flex flex-col items-stretch gap-1">
      <button
        ref={openerRef}
        type="button"
        className={buttonClass("danger")}
        onClick={() => setOpen(true)}
      >
        Delete
      </button>
      {state?.tone === "error" ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {state.message}
        </p>
      ) : null}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="fixed inset-0 m-auto h-fit w-[min(28rem,calc(100vw-2rem))] rounded-2xl border-0 bg-transparent p-0 text-foreground backdrop:bg-navy/50"
        onClose={closeDialog}
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
      >
        <div className={cardClass("px-5 py-5")}>
          <h2 id={titleId} className="text-lg font-semibold tracking-tight">
            Delete “{projectName}”?
          </h2>
          <p id={bodyId} className="mt-2 text-sm leading-6 text-muted-foreground">
            This removes the job, its revisions, and the client quote from this account.
          </p>
          {state?.tone === "error" ? (
            <p role="alert" className="mt-3 text-sm font-medium text-destructive">
              {state.message}
            </p>
          ) : null}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" className={buttonClass("secondary")} onClick={closeDialog}>
              Keep job
            </button>
            <form action={action}>
              <input type="hidden" name="bidId" value={bidId} />
              <input type="hidden" name="afterDelete" value={afterDelete} />
              <ConfirmDeleteButton />
            </form>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function ConfirmDeleteButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${buttonClass("destructive")} w-full sm:w-auto`}>
      {pending ? "Deleting…" : "Delete job"}
    </button>
  );
}
