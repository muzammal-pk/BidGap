"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { runIntelligenceAnalysis, type AgentActionState } from "@/app/actions/agent";
import { Alert, Badge, buttonClass, cardClass, inputClass } from "@/app/components/design";
import type { StructuredChange } from "@/app/lib/agent/interpret-scope";
import type { IntelligenceResult } from "@/app/lib/agent/schema";
import { formatCents, signedCents } from "@/app/lib/money";

export function IntelligenceAgent({
  bidId,
  projectName,
  clientName,
}: {
  bidId: string;
  projectName: string;
  clientName: string;
}) {
  const [state, action] = useActionState(runIntelligenceAnalysis, null);
  const [decision, setDecision] = useState<"review" | "rejected" | "held">("review");

  return (
    <div className="flex flex-col gap-6">
      <section className={cardClass("p-5 sm:p-6")}>
        <p className="text-sm font-medium text-brand">BidGap Intelligence Agent</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{projectName}</h1>
        <p className="mt-1 text-base text-muted-foreground">{clientName}</p>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Paste the GC note. BidGap will read the scope, compare it with this job, and prepare a private draft. Nothing is saved until you edit the job yourself.
        </p>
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
            className={`${inputClass()} min-h-36 py-2`}
            placeholder="Living room walls to 540 sqft&#10;Remove the front door&#10;Add closet ceiling touchup, 40 sqft"
          />
          <p className="text-sm text-muted-foreground">
            Paste the GC note as written. BidGap reads additions, removals, quantity changes, and missing measurements. Unclear work stays unresolved. Nothing is saved from this draft.
          </p>
          <AnalyzeButton />
          <StatusPanel state={state} />
        </form>
      </section>

      {state?.ok ? (
        <ResultView
          result={state.result}
          usage={state.usage}
          bidId={bidId}
          decision={decision}
          onReject={() => setDecision("rejected")}
          onHold={() => setDecision("held")}
        />
      ) : null}
    </div>
  );
}

function AnalyzeButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${buttonClass()} w-fit`} disabled={pending}>
      {pending ? "Analyzing…" : "Analyze GC message"}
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
        Submit a note to prepare a private revision draft. The live estimate stays unchanged.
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
  onReject,
  onHold,
}: {
  result: IntelligenceResult;
  usage: { userRemaining: number; accountRemaining: number };
  bidId: string;
  decision: "review" | "rejected" | "held";
  onReject: () => void;
  onHold: () => void;
}) {
  const changed = result.changes.filter((change) => change.changeType !== "unchanged");
  const unchanged = result.changes.filter((change) => change.changeType === "unchanged");
  return (
    <div className="flex flex-col gap-6">
      <section className={cardClass("p-5")}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="pending">Needs contractor review</Badge>
          <Badge tone="draft">{result.provider.label}</Badge>
        </div>
        <h2 className="mt-3 text-xl font-semibold">What BidGap understood</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{result.provider.summary}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {result.provider.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted-foreground">
          Analyses left today: {usage.userRemaining} for this account, {usage.accountRemaining} for the application.
        </p>
      </section>

      <section className={cardClass("p-5")}>
        <h2 className="text-xl font-semibold">Existing scope</h2>
        <ul className="mt-3 divide-y divide-border">
          {result.job.lines.map((line) => (
            <li key={line.lineKey} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between">
              <p className="text-sm font-medium">{line.description}</p>
              <p className="text-sm text-muted-foreground">
                {line.quantity} {line.unit}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className={cardClass("p-5")}>
        <h2 className="text-xl font-semibold">Detected scope changes</h2>
        {changed.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No actionable revision was identified. Existing scope stays unchanged until you edit the job.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {changed.map((change, index) => (
              <ChangeRow key={`${change.changeType}-${index}`} change={change} />
            ))}
          </ul>
        )}
        {unchanged.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Unchanged scope</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {unchanged.map((change) => (
                <li key={change.matchedLineKey ?? change.originalDescription}>
                  {change.originalDescription}
                  {change.quantity !== null && change.unit ? ` · ${change.quantity} ${change.unit}` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {result.unresolved.length > 0 ? (
          <div className="mt-4">
            <h3 className="text-sm font-semibold">Needs clarification</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {result.unresolved.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className={cardClass("p-5")}>
        <h2 className="text-xl font-semibold">Revision comparison</h2>
        {result.job.estimateOnly ? (
          <p className="mt-2 text-sm text-muted-foreground">This is the original estimate, so there is no earlier revision to compare.</p>
        ) : result.comparison.rows.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No revision rows were available for comparison.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {result.comparison.rows.map((row) => (
              <li key={row.key} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between">
                <p className="text-sm font-medium">{row.description}</p>
                <p className="text-sm text-muted-foreground">
                  {row.pill} · {row.tone}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardClass("p-5")}>
        <h2 className="text-xl font-semibold">Financial impact</h2>
        <p className="mt-1 text-sm text-muted-foreground">Private figures stay on this account. Clients never see cost or profit.</p>
        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Money label="Current client sell" value={formatCents(result.priceImpact.before.sellCents)} />
          <Money label="Current private cost" value={formatCents(result.priceImpact.before.costCents)} />
          <Money label="Proposed client sell" value={formatCents(result.priceImpact.after.sellCents)} />
          <Money label="Proposed private cost" value={formatCents(result.priceImpact.after.costCents)} />
          <Money label="Net sell change" value={signedOrDash(result.money.netSellCents)} />
          <Money label="Net cost change" value={signedOrDash(result.money.netCostCents)} />
          <Money label="Added sell" value={formatCents(result.money.addedSellCents)} />
          <Money label="Removed sell" value={formatCents(result.money.removedSellCents)} />
          <Money label="Added private cost" value={formatCents(result.money.addedCostCents)} />
          <Money label="Removed private cost" value={formatCents(result.money.removedCostCents)} />
          <Money label="Profit impact" value={signedOrDash(result.money.profitImpactCents)} positive={result.money.profitImpactCents} />
          <Money label="Margin before" value={result.money.marginBefore ?? "—"} />
          <Money label="Margin after" value={result.money.marginAfter ?? "—"} />
        </dl>
        <ul className="mt-4 divide-y divide-border">
          {result.priceImpact.lines.map((line, index) => (
            <li key={`${line.lineKey}-${line.description}-${index}`} className="py-3">
              <p className="text-sm font-medium">
                {lineEffect(line.effect)} · {line.description}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {line.quantity !== null && line.unit ? `${line.quantity} ${line.unit}` : "Quantity not confirmed"}
                {` · Client ${formatCents(line.lineSellCents)} · Private cost ${formatCents(line.lineCostCents)}`}
              </p>
            </li>
          ))}
        </ul>
        {result.priceImpact.after.sellCents === null ? (
          <p className="mt-3 text-sm text-warning-fg">Some lines are unpriced, so the proposed totals stay incomplete.</p>
        ) : null}
      </section>

      <section className={cardClass("p-5")}>
        <h2 className="text-xl font-semibold">Risks to review</h2>
        {result.risks.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No additional risks were flagged from this note.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-3">
            {result.risks.map((risk, index) => (
              <li key={`${risk.title}-${index}`} className="rounded-lg border border-border px-4 py-3">
                <p className="text-sm font-semibold">
                  {risk.severity === "high" ? "High" : risk.severity === "medium" ? "Medium" : "Low"} · {risk.title}
                </p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{risk.explanation}</p>
                {risk.relatedItem ? <p className="mt-1 text-sm">Related: {risk.relatedItem}</p> : null}
                <p className="mt-1 text-sm">{risk.suggestedAction}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardClass("p-5")}>
        <h2 className="text-xl font-semibold">Revision proposal</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{result.draft.summary}</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{result.draft.note}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {changed.map((change, index) => (
            <li key={`draft-${change.changeType}-${index}`} className="text-sm">
              {labelFor(change.changeType)}: {change.newDescription ?? change.originalDescription}
              {change.quantity !== null && change.unit ? ` · ${change.quantity} ${change.unit}` : " · quantity not confirmed"}
            </li>
          ))}
        </ul>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {result.draft.nextActions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ul>
        {decision === "rejected" ? (
          <p className="mt-4 text-sm font-medium">Draft rejected. The live estimate was not changed.</p>
        ) : decision === "held" ? (
          <p className="mt-4 text-sm font-medium">Draft kept for review. Apply accepted changes in the job workspace.</p>
        ) : (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={buttonClass("secondary")} onClick={onReject}>
              Reject draft
            </button>
            <button type="button" className={buttonClass()} onClick={onHold}>
              Keep for review
            </button>
          </div>
        )}
        <Link href={`/b/${bidId}`} className={`${buttonClass("ghost")} mt-3 w-fit`}>
          Open job workspace
        </Link>
      </section>
    </div>
  );
}

function ChangeRow({ change }: { change: StructuredChange }) {
  return (
    <li className="rounded-lg border border-border px-4 py-3">
      <p className="text-sm font-semibold">
        {labelFor(change.changeType)}
        {change.certainty === "needs_review" ? " · needs review" : ""}
      </p>
      <p className="mt-1 text-sm">{change.newDescription ?? change.originalDescription}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        {change.changeType === "quantity" && change.previousQuantity !== null && change.previousQuantity !== undefined
          ? `Saved ${change.previousQuantity} ${change.unit ?? ""} → ${change.quantity ?? "?"} ${change.unit ?? ""}`.trim()
          : change.quantity !== null && change.unit
            ? `${change.quantity} ${change.unit}`
            : "Quantity not confirmed"}
        {change.matchedRateName ? ` · ${change.matchedRateName}` : ""}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{change.matchReason}</p>
      {change.clarification ? <p className="mt-1 text-sm">{change.clarification}</p> : null}
    </li>
  );
}

function Money({ label, value, positive }: { label: string; value: string; positive?: number | null }) {
  const tone = positive && positive > 0 ? "text-success" : "text-foreground";
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className={`mt-1 text-base font-semibold tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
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
