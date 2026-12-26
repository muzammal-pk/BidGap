"use client";

import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { ContractorShell, contractorNav } from "@/app/components/contractor-shell";
import { DeleteJobButton } from "@/app/components/delete-job-button";
import { DemoToolbar } from "@/app/components/demo-toolbar";
import { Badge, buttonClass, cardClass, homeButtonClass } from "@/app/components/design";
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
          <Link
            href="/sign-in?next=dashboard"
            className={homeButtonClass()}
          >
            Sign in
          </Link>
        </header>
        <main id="content" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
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
    <div className={`flex flex-col ${mode === "demo" ? "gap-6" : "gap-8"}`}>
      <header className={mode === "demo" ? "overflow-hidden rounded-[1.75rem] border border-border/90 bg-card shadow-[0_1px_1px_rgba(4,47,46,0.04),0_18px_40px_-28px_rgba(4,47,46,0.35)]" : "flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between"}>
        <div className={mode === "demo" ? "grid lg:grid-cols-[minmax(0,1.15fr)_minmax(19rem,0.85fr)]" : "contents"}>
          <div className={mode === "demo" ? "px-5 py-6 sm:px-8 sm:py-8" : undefined}>
            <Link href={signedIn ? "/dashboard/jobs" : "/"} className={`inline-flex items-center text-sm font-medium text-brand underline-offset-4 hover:underline ${mode === "demo" ? "min-h-8" : "min-h-11"}`}>
              {signedIn ? "Back to Jobs" : "Back to BidGap"}
            </Link>
            <p className={`mt-4 text-[11px] font-medium tracking-[0.14em] uppercase ${mode === "demo" ? "text-brand" : "text-muted-foreground"}`}>{estimate ? "Original estimate" : `Revision ${job.revision}`}</p>
            <h1 className={`${mode === "demo" ? "mt-2" : "mt-2"} text-3xl font-semibold tracking-tight text-foreground`}>{job.project_name}</h1>
            {mode === "demo" ? (
              <>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Riley Cho
                  <span aria-hidden="true"> · </span>
                  {job.client_name}
                </p>
                <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
                  Price only the change in this revision. Her cost stays off the client link.
                </p>
              </>
            ) : (
              <p className="mt-1 text-base text-muted-foreground">{job.client_name}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {marks.map((mark) => (
                <Badge key={mark.label} tone={mark.tone}>
                  {mark.label}
                </Badge>
              ))}
              {mode !== "demo" && job.created_at ? <span className="text-sm text-muted-foreground">Created {formatCreated(job.created_at)}</span> : null}
            </div>
          </div>
          <div className={mode === "demo" ? "flex flex-col justify-center border-t border-border bg-canvas px-5 py-6 sm:px-8 sm:py-8 lg:border-t-0 lg:border-l" : "flex flex-col items-stretch gap-3 sm:items-end"}>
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
              appearance={mode === "demo" ? "home" : "default"}
            />
            {mode === "owner" ? <DeleteJobButton bidId={job.id} projectName={job.project_name} afterDelete="jobs" /> : null}
          </div>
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
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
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
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          {estimate ? "Add a scope line" : `Update revision ${job.revision}`}
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="border-t border-border px-4 py-4 sm:px-5">
          <ScopeIntake bidId={job.id} />
        </div>
      </details>

      {collapseDemoPricing ? (
        <details id="rate-card" className={`${cardClass("group scroll-mt-24")}`}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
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
  if (job.approval_status === "approved" && job.status === "priced") return [{ tone: "approved", label: "Approved" }];
  if (job.status === "priced") return [{ tone: "priced", label: "Priced" }, { tone: "pending", label: "Waiting on the client" }];
  if (job.status === "incoming") return [{ tone: "draft", label: "Draft" }];
  return [{ tone: "priced", label: "Sent" }];
}

function formatCreated(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}
