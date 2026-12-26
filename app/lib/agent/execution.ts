import type { JobSession } from "@/app/lib/owned-job";

export type AgentExecution = {
  readonly session: JobSession;
  readonly bidId: string;
  readonly scopeText: string;
};
