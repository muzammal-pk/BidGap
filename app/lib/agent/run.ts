import type { AgentExecution } from "@/app/lib/agent/execution";
import { reserveAgentRun, type Reservation } from "@/app/lib/agent/reserve";
import { loadOwnedJob, type JobSession } from "@/app/lib/owned-job";

const BID_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const SCOPE_TEXT_LIMIT = 4000;
export const ANALYSIS_TIMEOUT_MS = 15000;

type Binding = {
  userId: string;
  bidId: string;
};

const live = new WeakMap<AgentExecution, Binding>();

// Internal runner. Production requests enter through beginAnalysis.

export type AnalysisInput = {
  bidId: string;
  scopeText?: string;
};

export type AnalysisFailure = {
  ok: false;
  code: "signed_out" | "forbidden" | "invalid" | "limit" | "unavailable";
  message: string;
  userRemaining?: number;
  accountRemaining?: number;
};

export type AnalysisSuccess<T> = {
  ok: true;
  value: T;
  usage: { userRemaining: number; accountRemaining: number };
};

export function activeExecution(value: AgentExecution | null | undefined): value is AgentExecution {
  if (!value || typeof value !== "object") return false;
  const bound = live.get(value);
  if (!bound) return false;
  return value.bidId === bound.bidId && value.session?.userId === bound.userId && Boolean(value.session?.client);
}

export async function withAgentAnalysis<T>(
  session: JobSession | null,
  input: AnalysisInput,
  run: (execution: AgentExecution) => Promise<T>,
): Promise<AnalysisSuccess<T> | AnalysisFailure> {
  if (!session?.userId || !session.client) {
    return { ok: false, code: "signed_out", message: "Sign in to analyze a job." };
  }
  const bidId = typeof input?.bidId === "string" ? input.bidId.trim() : "";
  if (!BID_ID.test(bidId)) {
    return { ok: false, code: "invalid", message: "That job reference is not valid." };
  }
  const scopeText = typeof input.scopeText === "string" ? input.scopeText : "";
  if (typeof input.scopeText === "string" && scopeText.trim().length === 0) {
    return { ok: false, code: "invalid", message: "Paste a GC note before analyzing." };
  }
  if (scopeText.length > SCOPE_TEXT_LIMIT) {
    return { ok: false, code: "invalid", message: "Paste a GC note of at most 4,000 characters." };
  }

  const loaded = await loadOwnedJob(session, bidId);
  if (!loaded.ok) {
    if (loaded.reason === "unavailable") {
      return { ok: false, code: "unavailable", message: "The job could not be read." };
    }
    return { ok: false, code: "forbidden", message: "This saved bid is not on your account." };
  }

  const reserved = await reserveAgentRun(session.userId);
  if (!reserved.ok) return failReservation(reserved);

  const execution = openExecution(session, bidId, scopeText);
  try {
    const value = await withTimeout(run(execution), ANALYSIS_TIMEOUT_MS);
    return {
      ok: true,
      value,
      usage: { userRemaining: reserved.userRemaining, accountRemaining: reserved.accountRemaining },
    };
  } catch {
    return { ok: false, code: "unavailable", message: "The analysis could not be completed." };
  } finally {
    closeExecution(execution);
  }
}

function openExecution(session: JobSession, bidId: string, scopeText: string): AgentExecution {
  const execution = Object.freeze({
    session: Object.freeze({ userId: session.userId, client: session.client }),
    bidId,
    scopeText,
  });
  live.set(execution, { userId: session.userId, bidId });
  return execution;
}

function closeExecution(execution: AgentExecution): void {
  live.delete(execution);
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function failReservation(reserved: Extract<Reservation, { ok: false }>): AnalysisFailure {
  return {
    ok: false,
    code: reserved.code,
    message: reserved.message,
    userRemaining: reserved.userRemaining,
    accountRemaining: reserved.accountRemaining,
  };
}
