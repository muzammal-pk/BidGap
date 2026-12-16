"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveRateCard } from "@/app/actions/account";
import { runDemo, type DemoActionState } from "@/app/actions/demo";

const ghost =
  "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60";
const primary =
  "inline-flex h-9 cursor-pointer items-center rounded-md bg-blue-600 px-3 text-sm font-semibold whitespace-nowrap text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60";

export function DemoToolbar({
  signedIn,
  quoteHref,
  showDemoActions,
  bidId,
}: {
  signedIn: boolean;
  quoteHref: string | null;
  showDemoActions: boolean;
  bidId: string;
}) {
  const [state, formAction] = useActionState(runDemo, null);

  return (
    <div className="flex items-center gap-2">
      {showDemoActions ? (
        <form action={formAction}>
          <input type="hidden" name="bidId" value={bidId} />
          <DemoSubmit intent="reset" idle="Reset" busy="Resetting…" />
        </form>
      ) : null}
      {quoteHref ? (
        <>
          <Link
            id="gc-link"
            href={quoteHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-describedby="gc-link-hint"
            className={ghost}
          >
            Open GC Link
            <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
          </Link>
          <CopyLink href={quoteHref} />
        </>
      ) : null}
      {showDemoActions ? (
        signedIn ? (
          <form action={saveRateCard}>
            <SaveButton />
          </form>
        ) : (
          <Link id="save-card" href="/sign-in?next=clone" aria-describedby="save-card-hint" className={ghost}>
            Sign In
          </Link>
        )
      ) : (
        <Link href="/" className={ghost}>
          Demo workspace
        </Link>
      )}
      <form action={formAction}>
        <input type="hidden" name="bidId" value={bidId} />
        <DemoSubmit intent="price" idle="Price the Gap" busy="Pricing…" primaryButton />
      </form>
      <p
        id="demo-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className={`text-sm ${state?.message ? "fixed top-20 right-6 z-40 max-w-sm rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 shadow-lg" : "sr-only"} ${state?.tone === "error" ? "font-medium text-red-600" : ""}`}
      >
        {state?.message ?? ""}
      </p>
      <p id="gc-link-hint" className="sr-only">
        Opens the Northline Builders quote in a new tab.
      </p>
      <p id="save-card-hint" className="sr-only">
        Signs in and copies this rate card onto your account.
      </p>
    </div>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();
  return (
    <button
      id="save-card"
      type="submit"
      disabled={pending}
      aria-describedby="save-card-hint demo-status"
      className={ghost}
    >
      {pending ? "Saving…" : "Save"}
    </button>
  );
}

function CopyLink({ href }: { href: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={ghost}
      onClick={() => {
        const url = new URL(href, window.location.origin).toString();
        void navigator.clipboard.writeText(url).then(() => {
          setCopied(true);
        });
      }}
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}

function DemoSubmit({
  intent,
  idle,
  busy,
  primaryButton = false,
}: {
  intent: "price" | "reset";
  idle: string;
  busy: string;
  primaryButton?: boolean;
}) {
  const { pending, data } = useFormStatus();
  const active = pending && data?.get("intent") === intent;

  return (
    <button
      id={intent === "price" ? "price-gap" : "reset-demo"}
      type="submit"
      name="intent"
      value={intent}
      disabled={pending}
      aria-describedby="demo-status"
      className={primaryButton ? primary : ghost}
    >
      {active ? busy : idle}
    </button>
  );
}

export type { DemoActionState };
