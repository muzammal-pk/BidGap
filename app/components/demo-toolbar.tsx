"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveRateCard } from "@/app/actions/account";
import { buttonClass } from "@/app/components/design";
import { runDemo, type DemoActionState } from "@/app/actions/demo";

export function DemoToolbar({
  signedIn,
  quoteHref,
  showDemoActions,
  bidId,
  part = "all",
  linesNeedPrice = true,
}: {
  signedIn: boolean;
  quoteHref: string | null;
  showDemoActions: boolean;
  bidId: string;
  part?: "all" | "work" | "client";
  linesNeedPrice?: boolean;
}) {
  const [state, formAction] = useActionState(runDemo, null);
  const showWork = part !== "client";
  const showClient = part !== "work";
  const shareFirst = showClient && Boolean(quoteHref) && !linesNeedPrice;

  return (
    <div className="flex max-w-2xl flex-col gap-2 lg:items-end">
      <div className="flex flex-wrap items-center gap-2">
        {shareFirst && quoteHref ? <GcLink href={quoteHref} primary /> : null}
        {showWork && linesNeedPrice ? (
          <form action={formAction}>
            <input type="hidden" name="bidId" value={bidId} />
            <DemoSubmit intent="price" idle="Price the Gap" busy="Pricing…" primaryButton />
          </form>
        ) : null}
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted p-1">
          {showClient && quoteHref && !shareFirst ? <GcLink href={quoteHref} /> : null}
          {showClient && quoteHref ? <CopyLink href={quoteHref} /> : null}
          {showWork && !linesNeedPrice ? (
            <form action={formAction}>
              <input type="hidden" name="bidId" value={bidId} />
              <DemoSubmit intent="price" idle="Price the Gap" busy="Pricing…" />
            </form>
          ) : null}
          {showWork && showDemoActions ? (
            <form
              action={formAction}
              onSubmit={(event) => {
                const submitter = (event.nativeEvent as SubmitEvent).submitter;
                if (submitter instanceof HTMLButtonElement && submitter.value === "reset") {
                  const ok = window.confirm("Reset the Oak Street sample to its starting prices? This only affects the shared demo.");
                  if (!ok) event.preventDefault();
                }
              }}
            >
              <input type="hidden" name="bidId" value={bidId} />
              <DemoSubmit intent="reset" idle="Reset" busy="Resetting…" />
            </form>
          ) : null}
          {showWork && showDemoActions ? (
            signedIn ? (
              <form action={saveRateCard}>
                <SaveButton />
              </form>
            ) : (
              <Link id="save-card" href="/sign-in?next=clone" aria-describedby="save-card-hint" className={buttonClass("secondary")}>
                Sign In
              </Link>
            )
          ) : showWork ? (
            <Link href="/" className={buttonClass("secondary")}>
              Demo workspace
            </Link>
          ) : null}
        </div>
      </div>
      {showWork && !linesNeedPrice ? (
        <p className="max-w-sm text-sm leading-6 text-muted-foreground lg:text-right">
          All lines are priced. Send the client link. Price the Gap only fills a line that still has no price.
        </p>
      ) : null}
      {part !== "client" ? (
        <p
          id="demo-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={`text-sm ${state?.message ? "fixed top-20 right-4 z-40 max-w-sm rounded-xl border border-border bg-card px-4 py-3 text-foreground shadow-[0_12px_28px_-18px_rgba(15,39,68,0.35)]" : "sr-only"} ${state?.tone === "error" ? "font-medium text-danger-fg" : ""}`}
        >
          {state?.message ?? ""}
        </p>
      ) : null}
      {part !== "work" ? (
        <p id="gc-link-hint" className="sr-only">
          Opens the client quote in a new tab. The quote does not include your cost.
        </p>
      ) : null}
      {part !== "client" ? (
        <p id="save-card-hint" className="sr-only">
          Signs in and copies this rate card onto your account.
        </p>
      ) : null}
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
      className={buttonClass("secondary")}
    >
      {pending ? "Saving…" : "Save to my account"}
    </button>
  );
}

function GcLink({ href, primary = false }: { href: string; primary?: boolean }) {
  return (
    <Link
      id="gc-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-describedby="gc-link-hint"
      className={primary ? buttonClass() : buttonClass("secondary")}
    >
      Open GC Link
      <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
    </Link>
  );
}

function CopyLink({ href }: { href: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonClass("secondary")}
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
      className={primaryButton ? buttonClass() : buttonClass("secondary")}
    >
      {active ? busy : idle}
    </button>
  );
}

export type { DemoActionState };
