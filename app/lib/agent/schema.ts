import type { LanguageAssist } from "@/app/lib/agent/provider";
import type { StructuredChange } from "@/app/lib/agent/interpret-scope";
import type { PriceImpact, PriceLine, RateCardResult, RevisionDraft, RiskFinding } from "@/app/lib/agent/tools";

export type MoneyDelta = {
  addedSellCents: number | null;
  removedSellCents: number | null;
  netSellCents: number | null;
  addedCostCents: number | null;
  removedCostCents: number | null;
  netCostCents: number | null;
  profitImpactCents: number | null;
  marginBefore: string | null;
  marginAfter: string | null;
};

export type ReviewRisk = {
  title: string;
  severity: "high" | "medium" | "low";
  explanation: string;
  relatedItem: string | null;
  financialConsequenceCents: number | null;
  suggestedAction: string;
};

export type IntelligenceResult = {
  ok: true;
  status: "needs_review";
  saved: false;
  approved: false;
  published: false;
  requiresHumanConfirmation: true;
  provider: LanguageAssist;
  job: RevisionDraft["job"];
  rateCard: RateCardResult;
  comparison: RevisionDraft["comparison"];
  scope: RevisionDraft["scope"];
  changes: StructuredChange[];
  unresolved: string[];
  priceImpact: PriceImpact;
  money: MoneyDelta;
  risks: ReviewRisk[];
  draft: {
    summary: string;
    nextActions: string[];
    note: string;
  };
};

export function moneyDelta(impact: PriceImpact): MoneyDelta {
  const added = impact.lines.filter((line) => line.effect === "added");
  const removed = impact.lines.filter((line) => line.effect === "removed");
  return {
    addedSellCents: sumKnown(added.map((line) => line.lineSellCents)),
    removedSellCents: sumKnown(removed.map((line) => line.lineSellCents)),
    netSellCents: diff(impact.after.sellCents, impact.before.sellCents),
    addedCostCents: sumKnown(added.map((line) => line.lineCostCents)),
    removedCostCents: sumKnown(removed.map((line) => line.lineCostCents)),
    netCostCents: diff(impact.after.costCents, impact.before.costCents),
    profitImpactCents: diff(impact.after.profitCents, impact.before.profitCents),
    marginBefore: impact.before.marginLabel,
    marginAfter: impact.after.marginLabel,
  };
}

export function reconcilePricedChanges(
  changes: StructuredChange[],
  lines: PriceLine[],
  rates: RateCardResult["items"],
): StructuredChange[] {
  return changes.map((change) => {
    if (change.changeType !== "added" && change.changeType !== "unmatched") return change;
    const description = change.newDescription;
    if (!description) return change;
    const priced = lines.find(
      (line) =>
        (line.effect === "added" || line.effect === "unpriced") &&
        normalize(line.description) === normalize(description),
    );
    if (!priced) return change;
    if (priced.effect === "unpriced" || priced.lineSellCents === null || priced.unitSellCents === null) {
      return {
        ...change,
        changeType: "unmatched",
        matchedRateName: null,
        certainty: "needs_review",
        matchReason: "No saved rate matches this added work.",
        clarification: "Choose or add a rate before this line can be priced.",
      };
    }
    const rate = matchingRate(priced, rates);
    return {
      ...change,
      changeType: "added",
      certainty: "stated",
      matchedRateName: rate?.taskName ?? change.matchedRateName,
      matchReason: rate
        ? `Matched the contractor rate “${rate.taskName}” with the saved rate-card matcher.`
        : "Priced from the contractor rate card.",
      clarification: null,
    };
  });
}

export function reviewRisks(findings: RiskFinding[], changes: StructuredChange[]): ReviewRisk[] {
  const risks: ReviewRisk[] = findings.map((finding) => ({
    title: riskTitle(finding.code),
    severity: riskSeverity(finding.code),
    explanation: finding.message,
    relatedItem: relatedFromMessage(finding.message),
    financialConsequenceCents: null,
    suggestedAction: riskAction(finding.code),
  }));

  for (const change of changes) {
    if (change.changeType === "missing_quantity") {
      risks.push({
        title: "Missing quantity",
        severity: "high",
        explanation: change.clarification ?? "The GC note does not include a quantity BidGap can price.",
        relatedItem: change.newDescription,
        financialConsequenceCents: null,
        suggestedAction: "Ask the GC for a quantity and unit before pricing this work.",
      });
    }
    if (change.changeType === "unmatched") {
      risks.push({
        title: "No matching rate",
        severity: "high",
        explanation: change.matchReason,
        relatedItem: change.newDescription,
        financialConsequenceCents: null,
        suggestedAction: "Add or select a rate-card item. Do not invent a price.",
      });
    }
    if (change.changeType === "ambiguous") {
      risks.push({
        title: "Ambiguous scope",
        severity: "medium",
        explanation: change.clarification ?? change.matchReason,
        relatedItem: change.newDescription ?? change.originalDescription,
        financialConsequenceCents: null,
        suggestedAction: "Clarify the requested change before editing the estimate.",
      });
    }
  }

  return prioritize(risks).slice(0, 12);
}

export function validateIntelligenceResult(value: unknown): IntelligenceResult | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<IntelligenceResult>;
  if (row.ok !== true || row.status !== "needs_review") return null;
  if (row.saved !== false || row.approved !== false || row.published !== false) return null;
  if (row.requiresHumanConfirmation !== true) return null;
  if (!row.provider || row.provider.liveModel !== false) return null;
  if (!row.job || !row.priceImpact || !row.money || !Array.isArray(row.changes) || !Array.isArray(row.risks)) return null;
  if (!row.draft || typeof row.draft.summary !== "string") return null;
  return row as IntelligenceResult;
}

function sumKnown(values: Array<number | null>): number | null {
  if (values.length === 0) return 0;
  if (values.some((value) => value === null)) return null;
  return values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
}

function diff(after: number | null, before: number | null): number | null {
  if (after === null || before === null) return null;
  return after - before;
}

function riskTitle(code: RiskFinding["code"]): string {
  if (code === "missing_price") return "Unpriced line";
  if (code === "unmatched_rate") return "Unmatched rate";
  if (code === "low_margin") return "Low margin";
  if (code === "negative_margin") return "Negative margin";
  if (code === "ambiguous_quantity") return "Ambiguous quantity";
  if (code === "ambiguous_unit") return "Ambiguous unit";
  if (code === "incomplete_scope") return "Incomplete scope";
  return "Needs clarification";
}

function riskSeverity(code: RiskFinding["code"]): ReviewRisk["severity"] {
  if (code === "negative_margin" || code === "unmatched_rate" || code === "missing_price") return "high";
  if (code === "low_margin" || code === "ambiguous_quantity" || code === "unresolved_instruction") return "medium";
  return "low";
}

function riskAction(code: RiskFinding["code"]): string {
  if (code === "unmatched_rate" || code === "missing_price") return "Review the rate card and price the line yourself.";
  if (code === "low_margin" || code === "negative_margin") return "Review cost and sell prices before sending the quote.";
  return "Confirm the scope with the GC or edit the line in the job workspace.";
}

function relatedFromMessage(message: string): string | null {
  const match = message.match(/“([^”]+)”/);
  return match?.[1] ?? null;
}

function prioritize(risks: ReviewRisk[]): ReviewRisk[] {
  const rank = { high: 0, medium: 1, low: 2 };
  return [...risks].sort((left, right) => rank[left.severity] - rank[right.severity]);
}

function matchingRate(line: PriceLine, rates: RateCardResult["items"]): RateCardResult["items"][number] | null {
  const hits = rates.filter(
    (item) =>
      item.unit === line.unit &&
      item.unitCostCents === line.unitCostCents &&
      item.unitSellCents === line.unitSellCents,
  );
  return hits.length === 1 ? hits[0] : null;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
