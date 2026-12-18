import type { JobSession } from "@/app/lib/owned-job";

export type AgentExecution = {
  session: JobSession;
  bidId: string;
  scopeText: string;
};

const live = new WeakSet<AgentExecution>();

export function issueExecution(execution: AgentExecution): AgentExecution {
  live.add(execution);
  return execution;
}

export function activeExecution(value: AgentExecution | null | undefined): value is AgentExecution {
  return Boolean(value) && live.has(value as AgentExecution);
}
