import type { AgentExecution } from "@/app/lib/agent/execution";
import { interpretScope } from "@/app/lib/agent/interpret-scope";
import { assistWithLanguage, validateLanguageAssist } from "@/app/lib/agent/provider";
import {
  moneyDelta,
  reconcilePricedChanges,
  reviewRisks,
  validateIntelligenceResult,
  type IntelligenceResult,
} from "@/app/lib/agent/schema";
import { prepareRevisionDraft, type RevisionDraft, type ToolFailure } from "@/app/lib/agent/tools";

export async function runIntelligenceDraft(
  execution: AgentExecution,
): Promise<IntelligenceResult | ToolFailure> {
  const draft = await prepareRevisionDraft(execution);
  if (!draft.ok) return draft;
  return completeIntelligence(execution, draft);
}

async function completeIntelligence(
  execution: AgentExecution,
  draft: RevisionDraft,
): Promise<IntelligenceResult | ToolFailure> {
  const interpreted = interpretScope(
    execution.scopeText,
    draft.job.lines.map((line) => ({ lineKey: line.lineKey, description: line.description })),
    draft.job.lines.map((line) => ({
      lineKey: line.lineKey,
      description: line.description,
      quantity: line.quantity,
      unit: line.unit,
    })),
    draft.rateCard.items.map((item) => ({ taskName: item.taskName, unit: item.unit })),
  );
  const changes = reconcilePricedChanges(interpreted.changes, draft.priceImpact.lines, draft.rateCard.items);

  const assist = await assistWithLanguage({
    scopeText: execution.scopeText,
    changeCount: changes.filter((change) => change.changeType !== "unchanged").length,
    unresolvedCount: interpreted.unresolved.length,
  });
  if (!assist.ok) {
    return { ok: false, code: "unavailable", message: assist.message };
  }
  const provider = validateLanguageAssist(assist.value);
  if (!provider) {
    return { ok: false, code: "unavailable", message: "The analysis response was not valid." };
  }

  const result: IntelligenceResult = {
    ok: true,
    status: "needs_review",
    saved: false,
    approved: false,
    published: false,
    requiresHumanConfirmation: true,
    provider,
    job: draft.job,
    rateCard: draft.rateCard,
    comparison: draft.comparison,
    scope: {
      ...draft.scope,
      unresolved: unique([...draft.scope.unresolved, ...interpreted.unresolved]),
    },
    changes,
    unresolved: unique([...draft.scope.unresolved, ...interpreted.unresolved]),
    priceImpact: draft.priceImpact,
    money: moneyDelta(draft.priceImpact),
    risks: reviewRisks(draft.risks.findings, changes),
    draft: {
      summary: provider.summary,
      nextActions: [
        "Review every added, removed, and uncertain line.",
        "Clarify missing quantities with the GC.",
        "Apply only the confirmed changes. Unresolved work stays unwritten.",
        "Do not send or approve a quote from this draft.",
      ],
      note: "This proposal is not saved, approved, published, or sent.",
    },
  };

  return validateIntelligenceResult(result) ?? { ok: false, code: "unavailable", message: "The analysis response was not valid." };
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}
