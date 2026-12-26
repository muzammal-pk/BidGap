"use server";

import { beginAnalysis } from "@/app/lib/agent/begin";
import { validateIntelligenceResult, type IntelligenceResult } from "@/app/lib/agent/schema";
import type { AnalysisFailure } from "@/app/lib/agent/run";

export type AgentActionState =
  | { ok: true; result: IntelligenceResult; usage: { userRemaining: number; accountRemaining: number } }
  | { ok: false; code: AnalysisFailure["code"] | "invalid_result"; message: string };

export async function runIntelligenceAnalysis(
  _previous: AgentActionState | null,
  formData: FormData,
): Promise<AgentActionState> {
  const bidId = String(formData.get("bidId") ?? "").trim();
  const scopeText = String(formData.get("scopeText") ?? "");
  const analysis = await beginAnalysis({ bidId, scopeText });
  if (!analysis.ok) {
    return { ok: false, code: analysis.code, message: safeMessage(analysis.code, analysis.message) };
  }
  if (!analysis.value.ok) {
    return { ok: false, code: "unavailable", message: "The analysis could not be completed." };
  }
  const result = validateIntelligenceResult(analysis.value);
  if (!result) {
    return { ok: false, code: "invalid_result", message: "The analysis response was not valid." };
  }
  return { ok: true, result, usage: analysis.usage };
}

function safeMessage(code: AnalysisFailure["code"], message: string): string {
  if (code === "signed_out") return "Sign in to analyze a job.";
  if (code === "forbidden") return "This saved bid is not on your account.";
  if (code === "invalid") return message;
  if (code === "limit") return "The daily analysis limit has been reached. Nothing was saved.";
  return "The analysis could not be completed.";
}
