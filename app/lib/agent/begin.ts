import { runIntelligenceDraft } from "@/app/lib/agent/orchestrate";
import { withAgentAnalysis, type AnalysisInput } from "@/app/lib/agent/run";
import { readSession } from "@/app/lib/session";

// Production entry for Intelligence Agent analysis. Identity comes only from
// the trusted cookie session. Callers cannot supply a user id, database client, or SQL.
export async function beginAnalysis(input: AnalysisInput) {
  const session = await readSession();
  return withAgentAnalysis(
    session ? { userId: session.userId, client: session.client } : null,
    input,
    (execution) => runIntelligenceDraft(execution),
  );
}
