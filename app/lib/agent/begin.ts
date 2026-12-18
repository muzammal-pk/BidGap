import { withAgentAnalysis, type AnalysisInput } from "@/app/lib/agent/run";
import { prepareRevisionDraft } from "@/app/lib/agent/tools";
import { readSession } from "@/app/lib/session";

export async function beginAnalysis(input: AnalysisInput) {
  const session = await readSession();
  return withAgentAnalysis(
    session ? { userId: session.userId, client: session.client } : null,
    input,
    (execution) => prepareRevisionDraft(execution),
  );
}
