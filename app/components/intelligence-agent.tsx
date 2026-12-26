"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeft, ClipboardList, Lock, ScanSearch, ShieldAlert } from "lucide-react";
import { applyIntelligenceChanges, runIntelligenceAnalysis, type AgentActionState, type ApplyActionState } from "@/app/actions/agent";
import { Alert, Badge, buttonClass, cardClass, inputClass } from "@/app/components/design";
import { formatCreated } from "@/app/dashboard/load-jobs";
import type { StructuredChange } from "@/app/lib/agent/interpret-scope";
import type { IntelligenceResult, ReviewRisk } from "@/app/lib/agent/schema";
import { formatCents, signedCents } from "@/app/lib/money";
import { SCOPE_REVIEW_SAMPLE } from "@/app/lib/parse-gc-message";

const UNRESOLVED_TYPES = new Set<StructuredChange["changeType"]>(["missing_quantity", "unmatched", "ambiguous"]);

export function IntelligenceAgent({
  bidId,
  projectName,
  clientName,
  revision,
  estimateOnly,
  status,
  approvalStatus,
  createdAt,
  sellTotalCents,
}: {
  bidId: string;
  projectName: string;
  clientName: string;
  revision: number;
  estimateOnly: boolean;
  status: string;
  approvalStatus: string | null;
  createdAt: string | null;
  sellTotalCents: number | null;
}) {
  const [state, action] = useActionState(runIntelligenceAnalysis, null);
  const [applyState, applyAction] = useActionState(applyIntelligenceChanges, null);
  const [decision, setDecision] = useState<"review" | "rejected">("review");
  const [scopeText, setScopeText] = useState("");

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-5">
        <Link href="/dashboard/intelligence" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-brand underline-offset-4 hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to scope review
        </Link>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              {estimateOnly ? "Original estimate" : `Revision ${revision}`}
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{projectName}</h1>
            <p className="mt-1 text-base text-muted-foreground">{clientName}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <JobStatus status={status} approvalStatus={approvalStatus} />
              <AnalysisStatus state={state} decision={decision} />
              {createdAt ? <span className="text-sm text-muted-foreground">Created {formatCreated(createdAt)}</span> : null}
            </div>
          </div>
          <div className={`${cardClass("min-w-56 px-5 py-4")}`}>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Current client quote</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{formatCents(sellTotalCents)}</p>
            <p className="mt-1 text-sm text-muted-foreground">Saved on this revision. The draft does not replace it.</p>
          </div>
        </div>
      </header>

      <section className={cardClass("p-5 sm:p-6")}>
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-muted text-brand">
            <ScanSearch aria-hidden="true" className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">GC scope-change note</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
              Paste the GC note as written. BidGap reads additions, removals, quantity changes, and missing measurements. Prices come from the saved rate card. No live model is called. Unclear work stays unresolved and is not written.
            </p>
          </div>
        </div>
        <form action={action} className="mt-5 flex flex-col gap-3">
          <input type="hidden" name="bidId" value={bidId} />
          <label htmlFor="scopeText" className="text-sm font-semibold">
            GC scope-change message
          </label>
          <textarea
            id="scopeText"
            name="scopeText"
            rows={8}
            maxLength={4000}
            required
            value={scopeText}
            onChange={(event) => setScopeText(event.target.value)}
            className={`${inputClass()} min-h-36 py-2`}
            placeholder="Living room walls to 540 sqft&#10;Remove the hall walls&#10;Add interior wall paint, 40 sqft&#10;Repaint the hallway"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass("secondary")} onClick={() => setScopeText(SCOPE_REVIEW_SAMPLE)}>
              Load sample GC note
            </button>
            <AnalyzeButton />
          </div>
          <StatusPanel state={state} />
        </form>
      </section>

      {state?.ok ? (
        <ResultView
          result={state.result}
          usage={state.usage}
          bidId={bidId}
          decision={decision}
          applyState={applyState}
          applyAction={applyAction}
          onReject={() => setDecision("rejected")}
        />
      ) : null}
    </div>
  );
}

function AnalyzeButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${buttonClass()} w-fit`} disabled={pending}>
      {pending ? "Reviewing…" : "Review GC note"}
    </button>
  );
}

function StatusPanel({ state }: { state: AgentActionState | null }) {
  const { pending } = useFormStatus();
  if (pending) {
    return (
      <Alert tone="info" title="Analysis in progress">
        Checking this job, reserving one analysis, and preparing a review draft.
      </Alert>
    );
  }
  if (!state) {
    return (
      <Alert tone="info" title="Waiting for a GC message">
        Submit a note to prepare a private scope review. The live estimate stays unchanged until you apply confirmed changes.
      </Alert>
    );
  }
  if (!state.ok) {
    return (
      <Alert tone="error" title="Analysis failed">
        {state.message}
      </Alert>
    );
  }
  return (
    <Alert tone="success" title="Needs contractor review">
      Draft prepared. It has not been saved, approved, published, or sent.
    </Alert>
  );
}

function ResultView({
  result,
  usage,
  bidId,
  decision,
  applyState,
  applyAction,
  onReject,
}: {
  result: IntelligenceResult;
  usage: { userRemaining: number; accountRemaining: number };
  bidId: string;
  decision: "review" | "rejected";
  applyState: ApplyActionState;
  applyAction: (formData: FormData) => void;
  onReject: () => void;
}) {
  const counts = changeCounts(result.changes);
  const unresolvedChanges = result.changes.filter((change) => UNRESOLVED_TYPES.has(change.changeType));
  const matchedRates = result.changes.filter((change) => change.matchedRateName && !UNRESOLVED_TYPES.has(change.changeType));
  const totalsComplete =
    result.priceImpact.after.sellCents !== null &&
    result.priceImpact.after.costCents !== null &&
    result.money.netSellCents !== null &&
    result.money.profitImpactCents !== null;

  return (
    <div className="flex flex-col gap-8">
      <ExecutiveSummary result={result} counts={counts} usage={usage} totalsComplete={totalsComplete} />
      <ScopeChanges result={result} matchedRates={matchedRates} />
      <UnresolvedPanel changes={unresolvedChanges} unresolved={result.unresolved} risks={result.risks} />
      <FinancialImpact result={result} totalsComplete={totalsComplete} />
      <DraftReview
        result={result}
        bidId={bidId}
        decision={decision}
        applyState={applyState}
        applyAction={applyAction}
        onReject={onReject}
      />
    </div>
  );
}

function ExecutiveSummary({
  result,
  counts,
  usage,
  totalsComplete,
}: {
  result: IntelligenceResult;
  counts: ReturnType<typeof changeCounts>;
  usage: { userRemaining: number; accountRemaining: number };
  totalsComplete: boolean;
}) {
  return (
    <section className={cardClass("overflow-hidden")} aria-labelledby="summary-heading">
      <div className="border-b border-border px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="pending">Needs contractor review</Badge>
          <Badge tone="draft">{result.provider.label}</Badge>
        </div>
        <h2 id="summary-heading" className="mt-3 text-xl font-semibold tracking-tight">
          Executive summary
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{result.provider.summary}</p>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-foreground">{recommendation(counts, totalsComplete)}</p>
      </div>
      <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        <CountCell label="Added" value={counts.added} />
        <CountCell label="Removed" value={counts.removed} />
        <CountCell label="Quantity changed" value={counts.quantity} />
        <CountCell label="Unresolved" value={counts.unresolved} warn={counts.unresolved > 0} />
      </dl>
      <div className="px-5 py-4 sm:px-6">
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {result.provider.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">
          Analyses left today: {usage.userRemaining} for this account, {usage.accountRemaining} for the application.
        </p>
      </div>
    </section>
  );
}

function ScopeChanges({
  result,
  matchedRates,
}: {
  result: IntelligenceResult;
  matchedRates: StructuredChange[];
}) {
  return (
    <section className="flex flex-col gap-4" aria-labelledby="scope-heading">
      <div>
        <h2 id="scope-heading" className="text-xl font-semibold tracking-tight">
          Scope changes
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">Structured from the GC note and the saved job. Unconfirmed work stays out of the priced proposal.</p>
      </div>
      <ChangeGroup title="Added work" empty="No added work was confirmed from this note." changes={result.changes.filter((change) => change.changeType === "added")} />
      <ChangeGroup title="Removed work" empty="No removed work was confirmed from this note." changes={result.changes.filter((change) => change.changeType === "removed")} />
      <ChangeGroup title="Quantity changes" empty="No quantity change was confirmed from this note." changes={result.changes.filter((change) => change.changeType === "quantity")} />
      <ChangeGroup title="Unchanged work" empty="No unchanged lines were returned." changes={result.changes.filter((change) => change.changeType === "unchanged")} />
      <section className={cardClass("overflow-hidden")}>
        <div className="border-b border-border px-5 py-4">
          <h3 className="text-base font-semibold">Matched rate-card items</h3>
        </div>
        {matchedRates.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No structured change named a matched rate-card item.</p>
        ) : (
          <ChangeTable changes={matchedRates} />
        )}
      </section>
      <section className={cardClass("overflow-hidden")}>
        <div className="border-b border-border px-5 py-4">
          <h3 className="text-base font-semibold">Existing scope</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-5 py-3 font-semibold">Line</th>
                <th className="px-5 py-3 font-semibold">Quantity</th>
              </tr>
            </thead>
            <tbody>
              {result.job.lines.map((line) => (
                <tr key={line.lineKey} className="border-t border-border">
                  <td className="px-5 py-3 font-medium">{line.description}</td>
                  <td className="px-5 py-3 tabular-nums text-muted-foreground">
                    {line.quantity} {line.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className={cardClass("overflow-hidden")}>
        <div className="border-b border-border px-5 py-4">
          <h3 className="text-base font-semibold">Saved revision comparison</h3>
        </div>
        {result.job.estimateOnly ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">This is the original estimate, so there is no earlier revision to compare.</p>
        ) : result.comparison.rows.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No revision rows were available for comparison.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th className="px-5 py-3 font-semibold">Line</th>
                  <th className="px-5 py-3 font-semibold">Earlier</th>
                  <th className="px-5 py-3 font-semibold">Current</th>
                  <th className="px-5 py-3 font-semibold">Change</th>
                </tr>
              </thead>
              <tbody>
                {result.comparison.rows.map((row) => (
                  <tr key={row.key} className="border-t border-border">
                    <td className="px-5 py-3 font-medium">{row.description}</td>
                    <td className="px-5 py-3 text-muted-foreground">{row.leftQty ?? "—"}</td>
                    <td className="px-5 py-3 text-muted-foreground">{row.rightQty ?? "—"}</td>
                    <td className="px-5 py-3">{row.pill}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

function UnresolvedPanel({
  changes,
  unresolved,
  risks,
}: {
  changes: StructuredChange[];
  unresolved: string[];
  risks: ReviewRisk[];
}) {
  const prominent = changes.length > 0 || unresolved.length > 0 || risks.some((risk) => risk.severity !== "low");
  return (
    <section
      className={`${cardClass("overflow-hidden")} ${prominent ? "border-warning-fg/25" : ""}`}
      aria-labelledby="unresolved-heading"
    >
      <div className={`px-5 py-5 sm:px-6 ${prominent ? "bg-warning-bg" : ""}`}>
        <div className="flex items-start gap-3">
          <ShieldAlert aria-hidden="true" className={`mt-0.5 size-5 ${prominent ? "text-warning-fg" : "text-muted-foreground"}`} />
          <div>
            <h2 id="unresolved-heading" className="text-xl font-semibold tracking-tight">
              Unresolved items and risks
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
              Missing quantities, unmatched rates, and ambiguous instructions stay here until you clarify them. They are not treated as confirmed work.
            </p>
          </div>
        </div>
      </div>
      {changes.length === 0 && unresolved.length === 0 && risks.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted-foreground">No unresolved items or additional risks were flagged from this note.</p>
      ) : (
        <div className="flex flex-col gap-5 px-5 py-5 sm:px-6">
          {changes.length > 0 ? <ChangeTable changes={changes} /> : null}
          {unresolved.length > 0 ? (
            <div>
              <h3 className="text-sm font-semibold">Needs clarification</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {unresolved.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {risks.length > 0 ? (
            <ul className="flex flex-col gap-3">
              {risks.map((risk, index) => (
                <li key={`${risk.title}-${index}`} className={`rounded-xl border px-4 py-3 ${riskSurface(risk.severity)}`}>
                  <p className="text-sm font-semibold">
                    {severityLabel(risk.severity)} · {risk.title}
                  </p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{risk.explanation}</p>
                  {risk.relatedItem ? <p className="mt-1 text-sm">Related: {risk.relatedItem}</p> : null}
                  <p className="mt-1 text-sm">{risk.suggestedAction}</p>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </section>
  );
}

function FinancialImpact({ result, totalsComplete }: { result: IntelligenceResult; totalsComplete: boolean }) {
  return (
    <section className={cardClass("overflow-hidden")} aria-labelledby="finance-heading">
      <div className="border-b border-border px-5 py-5 sm:px-6">
        <h2 id="finance-heading" className="text-xl font-semibold tracking-tight">
          Financial impact
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Figures come from the existing pricing engine. Client sell is what a quotation can show. Cost, profit, and margin stay on this account.
        </p>
      </div>
      {!totalsComplete ? (
        <div className="border-b border-border bg-warning-bg px-5 py-3 text-sm text-warning-fg sm:px-6">
          Some lines are unpriced or incomplete, so the proposed totals are not final.
        </div>
      ) : null}
      <div className="grid gap-px bg-border lg:grid-cols-2">
        <div className="bg-card px-5 py-5 sm:px-6">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Customer-facing</p>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Money label="Previous selling price" value={formatCents(result.priceImpact.before.sellCents)} />
            <Money label="Proposed selling price" value={totalsComplete ? formatCents(result.priceImpact.after.sellCents) : "Incomplete"} />
            <Money label="Selling price difference" value={totalsComplete ? signedOrDash(result.money.netSellCents) : "Incomplete"} />
          </dl>
        </div>
        <div className="bg-card px-5 py-5 sm:px-6">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <Lock aria-hidden="true" className="size-3.5" />
            Contractor private
          </p>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Money label="Previous private cost" value={formatCents(result.priceImpact.before.costCents)} />
            <Money label="Proposed private cost" value={totalsComplete ? formatCents(result.priceImpact.after.costCents) : "Incomplete"} />
            <Money label="Internal cost change" value={totalsComplete ? signedOrDash(result.money.netCostCents) : "Incomplete"} />
            <Money
              label="Profit impact"
              value={totalsComplete ? signedOrDash(result.money.profitImpactCents) : "Incomplete"}
              positive={totalsComplete ? result.money.profitImpactCents : null}
            />
            <Money label="Margin before" value={result.money.marginBefore ?? "—"} />
            <Money label="Margin after" value={totalsComplete ? (result.money.marginAfter ?? "—") : "Incomplete"} />
          </dl>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-4 border-t border-border px-5 py-4 sm:grid-cols-4 sm:px-6">
        <Money label="Added sell" value={formatCents(result.money.addedSellCents)} />
        <Money label="Removed sell" value={formatCents(result.money.removedSellCents)} />
        <Money label="Added private cost" value={formatCents(result.money.addedCostCents)} />
        <Money label="Removed private cost" value={formatCents(result.money.removedCostCents)} />
      </dl>
      <div className="overflow-x-auto border-t border-border">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-muted/50 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-5 py-3 font-semibold">Line</th>
              <th className="px-5 py-3 font-semibold">Effect</th>
              <th className="px-5 py-3 font-semibold">Quantity</th>
              <th className="px-5 py-3 font-semibold">Client sell</th>
              <th className="px-5 py-3 font-semibold">Private cost</th>
            </tr>
          </thead>
          <tbody>
            {result.priceImpact.lines.map((line, index) => (
              <tr key={`${line.lineKey}-${line.description}-${index}`} className="border-t border-border">
                <td className="px-5 py-3 font-medium">{line.description}</td>
                <td className="px-5 py-3">{lineEffect(line.effect)}</td>
                <td className="px-5 py-3 tabular-nums text-muted-foreground">
                  {line.quantity !== null && line.unit ? `${line.quantity} ${line.unit}` : "Quantity not confirmed"}
                </td>
                <td className="px-5 py-3 tabular-nums">{formatCents(line.lineSellCents)}</td>
                <td className="px-5 py-3 tabular-nums">{formatCents(line.lineCostCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DraftReview({
  result,
  bidId,
  decision,
  applyState,
  applyAction,
  onReject,
}: {
  result: IntelligenceResult;
  bidId: string;
  decision: "review" | "rejected";
  applyState: ApplyActionState;
  applyAction: (formData: FormData) => void;
  onReject: () => void;
}) {
  const proposed = result.changes.filter(
    (change) =>
      (change.changeType === "added" || change.changeType === "removed" || change.changeType === "quantity") &&
      change.quantity !== null &&
      Boolean(change.unit),
  );
  const confirmed = proposed.map((change) => ({
    changeType: change.changeType,
    matchedLineKey: change.matchedLineKey,
    description: change.newDescription ?? change.originalDescription ?? "",
    quantity: change.quantity,
    unit: change.unit,
  }));
  return (
    <section className={cardClass("p-5 sm:p-6")} aria-labelledby="draft-heading">
      <div className="flex items-start gap-3">
        <ClipboardList aria-hidden="true" className="mt-0.5 size-5 text-brand" />
        <div>
          <h2 id="draft-heading" className="text-xl font-semibold tracking-tight">
            Draft review
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{result.draft.summary}</p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{result.draft.note}</p>
        </div>
      </div>
      <p className="mt-4 rounded-xl bg-muted px-4 py-3 text-sm leading-6">
        You make the final decision. Apply writes only confirmed added, removed, and quantity changes. Reject writes nothing. Unresolved work stays unwritten.
      </p>
      {proposed.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">No confirmed scope change is ready to apply from this draft.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
          {proposed.map((change, index) => (
            <li key={`draft-${change.changeType}-${index}`} className="px-4 py-3 text-sm">
              <span className="font-semibold">{labelFor(change.changeType)}</span>
              {": "}
              {change.newDescription ?? change.originalDescription}
              {change.quantity !== null && change.unit ? ` · ${change.quantity} ${change.unit}` : " · quantity not confirmed"}
            </li>
          ))}
        </ul>
      )}
      <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
        {result.draft.nextActions.map((action) => (
          <li key={action}>{action}</li>
        ))}
      </ul>
      {decision === "rejected" ? (
        <div className="mt-4">
          <Alert tone="error" title="Draft rejected">
            The live estimate was not changed.
          </Alert>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass("secondary")} onClick={onReject}>
              Reject draft
            </button>
            <form action={applyAction}>
              <input type="hidden" name="bidId" value={bidId} />
              <input type="hidden" name="changes" value={JSON.stringify(confirmed)} />
              <ApplyButton disabled={confirmed.length === 0} />
            </form>
          </div>
          {applyState?.ok === false ? (
            <p role="alert" className="text-sm font-medium text-danger-fg">
              {applyState.message}
            </p>
          ) : null}
        </div>
      )}
      <Link href={`/b/${bidId}`} className={`${buttonClass("ghost")} mt-3 w-fit`}>
        Open job workspace
      </Link>
    </section>
  );
}

function ChangeGroup({ title, empty, changes }: { title: string; empty: string; changes: StructuredChange[] }) {
  return (
    <section className={cardClass("overflow-hidden")}>
      <div className="border-b border-border px-5 py-4">
        <h3 className="text-base font-semibold">{title}</h3>
      </div>
      {changes.length === 0 ? <p className="px-5 py-4 text-sm text-muted-foreground">{empty}</p> : <ChangeTable changes={changes} />}
    </section>
  );
}

function ChangeTable({ changes }: { changes: StructuredChange[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-muted/50 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <tr>
            <th className="px-5 py-3 font-semibold">Item</th>
            <th className="px-5 py-3 font-semibold">Type</th>
            <th className="px-5 py-3 font-semibold">Quantity</th>
            <th className="px-5 py-3 font-semibold">Rate match</th>
          </tr>
        </thead>
        <tbody>
          {changes.map((change, index) => (
            <tr key={`${change.changeType}-${change.matchedLineKey ?? change.newDescription ?? change.originalDescription}-${index}`} className="border-t border-border align-top">
              <td className="px-5 py-3">
                <p className="font-medium">{change.newDescription ?? change.originalDescription}</p>
                <p className="mt-1 text-muted-foreground">{change.matchReason}</p>
                {change.clarification ? <p className="mt-1">{change.clarification}</p> : null}
              </td>
              <td className="px-5 py-3">
                {labelFor(change.changeType)}
                {change.certainty === "needs_review" ? " · needs review" : ""}
              </td>
              <td className="px-5 py-3 tabular-nums text-muted-foreground">{quantityLabel(change)}</td>
              <td className="px-5 py-3 text-muted-foreground">{change.matchedRateName ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CountCell({ label, value, warn = false }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="bg-card px-5 py-4">
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className={`mt-2 text-2xl font-semibold tabular-nums ${warn ? "text-warning-fg" : "text-foreground"}`}>{value}</dd>
    </div>
  );
}

function Money({ label, value, positive }: { label: string; value: string; positive?: number | null }) {
  const tone = positive && positive > 0 ? "text-success" : positive && positive < 0 ? "text-danger-fg" : "text-foreground";
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className={`mt-1 text-base font-semibold tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

function ApplyButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClass()} disabled={disabled || pending}>
      {pending ? "Applying…" : "Apply confirmed changes"}
    </button>
  );
}

function JobStatus({ status, approvalStatus }: { status: string; approvalStatus: string | null }) {
  if (approvalStatus === "approved") return <Badge tone="approved">Approved</Badge>;
  if (status === "priced") {
    return (
      <>
        <Badge tone="priced">Priced</Badge>
        <Badge tone="pending">Waiting on the client</Badge>
      </>
    );
  }
  if (status === "sent") return <Badge tone="priced">Sent</Badge>;
  return <Badge tone="draft">Draft</Badge>;
}

function AnalysisStatus({
  state,
  decision,
}: {
  state: AgentActionState | null;
  decision: "review" | "rejected";
}) {
  if (!state) return <Badge tone="draft">Waiting for a GC note</Badge>;
  if (!state.ok) return <Badge tone="pending">Analysis failed</Badge>;
  if (decision === "rejected") return <Badge tone="draft">Draft rejected</Badge>;
  return <Badge tone="pending">Needs contractor review</Badge>;
}

function changeCounts(changes: StructuredChange[]) {
  return {
    added: changes.filter((change) => change.changeType === "added").length,
    removed: changes.filter((change) => change.changeType === "removed").length,
    quantity: changes.filter((change) => change.changeType === "quantity").length,
    unresolved: changes.filter((change) => UNRESOLVED_TYPES.has(change.changeType)).length,
  };
}

function recommendation(counts: ReturnType<typeof changeCounts>, totalsComplete: boolean) {
  if (counts.unresolved > 0) {
    return "Clarify unresolved work before editing the estimate. Confirmed changes can still be reviewed, but missing or ambiguous items are not ready to price.";
  }
  if (!totalsComplete) {
    return "Review the draft carefully. Proposed totals stay incomplete until every affected line has a reliable price.";
  }
  if (counts.added + counts.removed + counts.quantity === 0) {
    return "No actionable revision was identified. Existing scope stays unchanged until you edit the job.";
  }
  return "Review the proposed revision, then apply the confirmed changes. Unresolved work stays unwritten.";
}

function quantityLabel(change: StructuredChange) {
  if (change.changeType === "quantity" && change.previousQuantity !== null && change.previousQuantity !== undefined) {
    return `Saved ${change.previousQuantity} ${change.unit ?? ""} → ${change.quantity ?? "?"} ${change.unit ?? ""}`.trim();
  }
  if (change.quantity !== null && change.unit) return `${change.quantity} ${change.unit}`;
  return "Quantity not confirmed";
}

function signedOrDash(value: number | null): string {
  return value === null ? "—" : signedCents(value);
}

function labelFor(type: StructuredChange["changeType"]): string {
  if (type === "added") return "Added";
  if (type === "removed") return "Removed";
  if (type === "quantity") return "Quantity changed";
  if (type === "missing_quantity") return "Missing quantity";
  if (type === "unmatched") return "Unmatched";
  if (type === "ambiguous") return "Ambiguous";
  return "Unchanged";
}

function lineEffect(effect: IntelligenceResult["priceImpact"]["lines"][number]["effect"]): string {
  if (effect === "added") return "Added";
  if (effect === "removed") return "Removed";
  if (effect === "quantity") return "Quantity changed";
  if (effect === "unpriced") return "Unpriced";
  return "Unchanged";
}

function severityLabel(severity: ReviewRisk["severity"]) {
  if (severity === "high") return "High";
  if (severity === "medium") return "Medium";
  return "Low";
}

function riskSurface(severity: ReviewRisk["severity"]) {
  if (severity === "high") return "border-danger-fg/20 bg-danger-bg";
  if (severity === "medium") return "border-warning-fg/20 bg-warning-bg";
  return "border-border bg-card";
}
