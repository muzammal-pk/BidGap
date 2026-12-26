"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { saveRateCard } from "@/app/actions/account";
import { buttonClass, homeButtonClass } from "@/app/components/design";
import { runDemo, type DemoActionState } from "@/app/actions/demo";

export function DemoToolbar({
  signedIn,
  quoteHref,
  showDemoActions,
  bidId,
  part = "all",
  linesNeedPrice = true,
  appearance = "default",
}: {
  signedIn: boolean;
  quoteHref: string | null;
  showDemoActions: boolean;
  bidId: string;
  part?: "all" | "work" | "client";
  linesNeedPrice?: boolean;
  appearance?: "default" | "home";
}) {
  const primary = appearance === "home" ? homeButtonClass() : buttonClass();
  const secondary = appearance === "home" ? homeButtonClass("secondary") : buttonClass("secondary");
  const [state, formAction] = useActionState(runDemo, null);
  const showWork = part !== "client";
  const showClient = part !== "work";
  const shareFirst = showClient && Boolean(quoteHref) && !linesNeedPrice;
  const home = appearance === "home";
  const actionClass = home ? "w-full" : "";
  const primaryAction = `${primary} ${actionClass}`.trim();
  const secondaryAction = `${secondary} ${actionClass}`.trim();

  return (
    <div className={home ? "flex w-full flex-col gap-3" : "flex max-w-2xl flex-col gap-2 lg:items-end"}>
      {home ? (
        <div className="flex flex-col gap-1">
          <p className="text-[11px] font-medium tracking-[0.14em] text-brand uppercase">Sample actions</p>
          <p className="text-sm leading-6 text-muted-foreground">This sample needs no account.</p>
        </div>
      ) : null}
      <div className={home ? "flex flex-col gap-2" : "flex flex-wrap items-center gap-2"}>
        {shareFirst && quoteHref ? <GcLink href={quoteHref} className={primaryAction} /> : null}
        {showWork && linesNeedPrice ? (
          <form action={formAction} className={home ? "w-full" : undefined}>
            <input type="hidden" name="bidId" value={bidId} />
            <DemoSubmit intent="price" idle="Price the Gap" busy="Pricing…" className={primaryAction} />
          </form>
        ) : null}
        <div className={home ? "grid grid-cols-1 gap-2 min-[420px]:grid-cols-2" : "flex flex-wrap items-center gap-1 rounded-xl bg-muted p-1"}>
          {showClient && quoteHref && !shareFirst ? <GcLink href={quoteHref} className={secondaryAction} /> : null}
          {showClient && quoteHref ? <CopyLink href={quoteHref} className={secondaryAction} /> : null}
          {showWork && !linesNeedPrice ? (
            <form action={formAction} className={home ? "min-w-0" : undefined}>
              <input type="hidden" name="bidId" value={bidId} />
              <DemoSubmit intent="price" idle="Price the Gap" busy="Pricing…" className={secondaryAction} />
            </form>
          ) : null}
          {showWork && showDemoActions ? (
            <form
              action={formAction}
              className={home ? "min-w-0" : undefined}
              onSubmit={(event) => {
                const submitter = (event.nativeEvent as SubmitEvent).submitter;
                if (submitter instanceof HTMLButtonElement && submitter.value === "reset") {
                  const ok = window.confirm("Reset the Oak Street sample to its starting prices? This only affects the shared demo.");
                  if (!ok) event.preventDefault();
                }
              }}
            >
              <input type="hidden" name="bidId" value={bidId} />
              <DemoSubmit intent="reset" idle="Reset" busy="Resetting…" className={secondaryAction} />
            </form>
          ) : null}
          {showWork && showDemoActions ? (
            signedIn ? (
              <form action={saveRateCard} className={home ? "min-w-0" : undefined}>
                <SaveButton className={secondaryAction} />
              </form>
            ) : (
              <Link id="save-card" href="/sign-in?next=clone" aria-describedby="save-card-hint" className={secondaryAction}>
                Save to account
              </Link>
            )
          ) : showWork ? (
            <Link href="/demo" className={secondaryAction}>
              Sample revision
            </Link>
          ) : null}
        </div>
      </div>
      {showWork && !linesNeedPrice ? (
        <p className={`max-w-sm text-sm leading-6 text-muted-foreground ${home ? "" : "lg:text-right"}`}>
          All lines are priced. Send the client link. Price the Gap only fills a line that still has no price.
        </p>
      ) : null}
      {part !== "client" ? (
        <p
          id="demo-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={`text-sm ${state?.message ? "fixed top-20 right-4 z-40 max-w-sm rounded-xl border border-border bg-card px-4 py-3 text-foreground shadow-[0_12px_28px_-18px_rgba(4,47,46,0.35)]" : "sr-only"} ${state?.tone === "error" ? "font-medium text-danger-fg" : ""}`}
        >
          {state?.message ?? ""}
        </p>
      ) : null}
      {part !== "work" ? (
        <p id="gc-link-hint" className="sr-only">
          Opens the client quote in a new tab. The quote does not include your cost.
        </p>
      ) : null}
      {part !== "client" && showDemoActions ? (
        <p id="save-card-hint" className="sr-only">
          Signs in and loads this sample job onto your account.
        </p>
      ) : null}
    </div>
  );
}

function SaveButton({ className }: { className: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      id="save-card"
      type="submit"
      disabled={pending}
      aria-describedby="save-card-hint demo-status"
      className={className}
    >
      {pending ? "Loading…" : "Load sample job"}
    </button>
  );
}

function GcLink({ href, className }: { href: string; className: string }) {
  return (
    <Link
      id="gc-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-describedby="gc-link-hint"
      className={className}
    >
      Open GC Link
      <ExternalLink aria-hidden="true" className="size-4 shrink-0" />
    </Link>
  );
}

function CopyLink({ href, className }: { href: string; className: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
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
  className,
}: {
  intent: "price" | "reset";
  idle: string;
  busy: string;
  className: string;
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
      className={className}
    >
      {active ? busy : idle}
    </button>
  );
}

export type { DemoActionState };
