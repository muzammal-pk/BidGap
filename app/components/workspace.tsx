"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { ContractorShell, contractorNav } from "@/app/components/contractor-shell";
import { DemoToolbar } from "@/app/components/demo-toolbar";
import { Badge, buttonClass, cardClass } from "@/app/components/design";
import { HowItWorks } from "@/app/components/how-it-works";
import { KpiStrip } from "@/app/components/kpi-strip";
import { LogoMark } from "@/app/components/logo-mark";
import { PricingPanel } from "@/app/components/pricing-panel";
import { RateCardEditor } from "@/app/components/rate-card-editor";
import { ScopeDiff } from "@/app/components/scope-diff";
import { ScopeIntake } from "@/app/components/scope-intake";
import { formatCents } from "@/app/lib/money";
import type { BidRow, OakStreet } from "@/app/lib/oak-street";

export function Workspace({
  data,
  mode,
  account,
}: {
  data: OakStreet;
  mode: "demo" | "owner";
  account: { name: string | null; email: string | null } | null;
}) {
  const body = <WorkspaceBody data={data} mode={mode} signedIn={account !== null} />;
  if (!account) {
    return (
      <div className="min-h-dvh bg-canvas text-base text-foreground">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:outline-2 focus:outline-offset-2 focus:outline-ring"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2 rounded-md font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            <LogoMark className="size-7" />
            BidGap
          </Link>
          <Link href="/sign-in?next=dashboard" className={buttonClass()}>
            Sign in
          </Link>
        </header>
        <main id="content" className="mx-auto w-full max-w-7xl px-4 py-2 sm:px-6 lg:px-8">
          {body}
        </main>
      </div>
    );
  }

  return (
    <ContractorShell signedIn dense name={account.name} email={account.email} nav={contractorNav}>
      {body}
    </ContractorShell>
  );
}

function WorkspaceBody({ data, mode, signedIn }: { data: OakStreet; mode: "demo" | "owner"; signedIn: boolean }) {
  const quoteHref = data.revision2.share_slug ? `/quote/${data.revision2.share_slug}` : null;
  const priced = data.revision2.status === "priced";
  const estimate = data.estimateOnly === true;
  const job = data.revision2;
  const marks = jobMarks(job);
  const linesNeedPrice = data.lines2.some((line) => line.line_sell_cents === null || line.line_cost_cents === null) || job.status === "incoming";
  const collapseDemoPricing = mode === "demo" && !priced;

  return (
    <div className={`flex flex-col ${mode === "demo" ? "gap-4" : "gap-8"}`}>
      <header className={`flex flex-col lg:flex-row lg:items-start lg:justify-between ${mode === "demo" ? "gap-4" : "gap-6"}`}>
        <div>
          <Link href={signedIn ? "/dashboard/jobs" : "/"} className={`inline-flex items-center text-sm font-medium text-brand underline-offset-4 hover:underline ${mode === "demo" ? "min-h-8" : "min-h-11"}`}>
            {signedIn ? "Back to Jobs" : "Sample job"}
          </Link>
          <p className="mt-2 text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">{estimate ? "Original estimate" : `Revision ${job.revision}`}</p>
          <h1 className={`${mode === "demo" ? "mt-1" : "mt-2"} text-3xl font-semibold tracking-tight text-foreground`}>{job.project_name}</h1>
          {mode === "demo" ? (
            <>
              <p className="mt-1 text-base font-medium text-foreground">Riley Cho</p>
              <p className="mt-1 max-w-2xl text-base leading-6 text-muted-foreground">
                She paints this house alone. Revision 2 should be priced as the gap, and her cost stays off the client link.
              </p>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">The Oak Street demo needs no account.</p>
              <p className="mt-1 text-base text-muted-foreground">{job.client_name}</p>
            </>
          ) : (
            <p className="mt-1 text-base text-muted-foreground">{job.client_name}</p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {marks.map((mark) => (
              <Badge key={mark.label} tone={mark.tone}>
                {mark.label}
              </Badge>
            ))}
            {mode !== "demo" && job.created_at ? <span className="text-sm text-muted-foreground">Created {formatCreated(job.created_at)}</span> : null}
          </div>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:items-end">
          {mode === "owner" ? (
            <Link href={`/dashboard/intelligence/${job.id}`} className={buttonClass()}>
              Open scope review
            </Link>
          ) : null}
          <DemoToolbar
            signedIn={signedIn}
            quoteHref={quoteHref}
            showDemoActions={mode === "demo"}
            bidId={job.id}
            part="all"
            linesNeedPrice={linesNeedPrice}
          />
        </div>
      </header>

      {mode === "demo" && !estimate ? (
        <ScopeDiff
          lines1={data.lines1}
          lines2={data.lines2}
          hideCost={false}
          leftTitle={`Revision ${data.revision1.revision} · earlier scope`}
          rightTitle={`Revision ${job.revision} · ${priced ? "priced" : "not priced yet"}`}
          leftTotal={`Client ${formatCents(data.revision1.sell_total_cents)} · private cost ${formatCents(data.revision1.cost_total_cents)}`}
          rightTotal={
            priced
              ? `Client ${formatCents(job.sell_total_cents)} · private cost ${formatCents(job.cost_total_cents)}`
              : "Client — · not priced"
          }
        />
      ) : null}

      <KpiStrip
        sell={job.sell_total_cents}
        cost={job.cost_total_cents}
        previousSell={estimate ? job.sell_total_cents : data.revision1.sell_total_cents}
        previousCost={estimate ? job.cost_total_cents : data.revision1.cost_total_cents}
        estimateOnly={estimate}
      />

      {estimate ? (
        <p className={`${cardClass("px-4 py-4 text-sm leading-6 text-muted-foreground")}`}>
          This is the first estimate, so there is no earlier revision to compare.
        </p>
      ) : mode === "demo" ? null : (
        <ScopeDiff
          lines1={data.lines1}
          lines2={data.lines2}
          hideCost={false}
          leftTitle={`Revision ${data.revision1.revision} · earlier scope`}
          rightTitle={`Revision ${job.revision} · ${priced ? "priced" : "not priced yet"}`}
          leftTotal={`Client ${formatCents(data.revision1.sell_total_cents)} · private cost ${formatCents(data.revision1.cost_total_cents)}`}
          rightTotal={
            priced
              ? `Client ${formatCents(job.sell_total_cents)} · private cost ${formatCents(job.cost_total_cents)}`
              : "Client — · not priced"
          }
        />
      )}

      <HowItWorks status={job.status} lines1={data.lines1} lines2={data.lines2} estimateOnly={estimate} />

      {collapseDemoPricing ? (
        <details className={`${cardClass("group")}`}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
            Line pricing
            <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <div className="border-t border-border">
            <PricingPanel bidId={job.id} lines={data.lines2} previousLines={estimate ? [] : data.lines1} />
          </div>
        </details>
      ) : (
        <PricingPanel bidId={job.id} lines={data.lines2} previousLines={estimate ? [] : data.lines1} />
      )}

      <details id="scope-update" className={`${cardClass("group scroll-mt-24")}`}>
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
          {estimate ? "Add a scope line" : `Update revision ${job.revision}`}
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="border-t border-border px-4 py-4 sm:px-5">
          <ScopeIntake bidId={job.id} />
        </div>
      </details>

      {collapseDemoPricing ? (
        <details id="rate-card" className={`${cardClass("group scroll-mt-24")}`}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-4 py-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:px-5 [&::-webkit-details-marker]:hidden">
            Rate card
            <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <div className="border-t border-border px-4 py-5 sm:px-5">
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              {data.rateItems.length} saved {data.rateItems.length === 1 ? "rate" : "rates"}. Changing a rate does not change a price already on this quote. Use Confirm reprice when you want the new rate applied.
            </p>
            <div className="mt-4">
              <RateCardEditor bidId={job.id} items={data.rateItems} embedded />
            </div>
          </div>
        </details>
      ) : (
        <section id="rate-card" className={`${cardClass("scroll-mt-24 px-4 py-5 sm:px-5")}`}>
          <h2 className="text-lg font-semibold tracking-tight">Rate card</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
            {data.rateItems.length} saved {data.rateItems.length === 1 ? "rate" : "rates"}. Changing a rate does not change a price already on this quote. Use Confirm reprice when you want the new rate applied.
          </p>
          <div className="mt-4">
            <RateCardEditor bidId={job.id} items={data.rateItems} embedded />
          </div>
        </section>
      )}
    </div>
  );
}

function jobMarks(job: BidRow): Array<{ tone: "draft" | "pending" | "priced" | "approved"; label: string }> {
  if (job.approval_status === "approved") return [{ tone: "approved", label: "Approved" }];
  if (job.status === "priced") return [{ tone: "priced", label: "Priced" }, { tone: "pending", label: "Waiting on the client" }];
  if (job.status === "incoming") return [{ tone: "draft", label: "Draft" }];
  return [{ tone: "priced", label: "Sent" }];
}

function formatCreated(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}
