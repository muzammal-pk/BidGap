import { adminClient } from "@/app/lib/admin";

export type Reservation =
  | { ok: true; userRemaining: number; accountRemaining: number }
  | {
      ok: false;
      code: "limit" | "unavailable";
      message: string;
      userRemaining?: number;
      accountRemaining?: number;
    };

type ReserveRow = {
  allowed?: boolean;
  user_remaining?: number;
  account_remaining?: number;
};

// Internal reservation helper. Production requests enter through beginAnalysis.
export async function reserveAgentRun(userId: string): Promise<Reservation> {
  if (!isReservedUser(userId)) {
    return { ok: false, code: "unavailable", message: "The analysis could not be reserved." };
  }
  try {
    const result = await adminClient().rpc("reserve_agent_run", { user_id: userId });
    if (result.error) {
      return { ok: false, code: "unavailable", message: "The analysis could not be reserved." };
    }
    const row = firstRow(result.data);
    if (!row || typeof row.allowed !== "boolean") {
      return { ok: false, code: "unavailable", message: "The analysis could not be reserved." };
    }
    const userRemaining = whole(row.user_remaining);
    const accountRemaining = whole(row.account_remaining);
    if (!row.allowed) {
      return {
        ok: false,
        code: "limit",
        message: "The daily analysis limit has been reached. Nothing was saved.",
        userRemaining,
        accountRemaining,
      };
    }
    return { ok: true, userRemaining, accountRemaining };
  } catch {
    return { ok: false, code: "unavailable", message: "The analysis could not be reserved." };
  }
}

function isReservedUser(userId: string): boolean {
  const value = userId.trim();
  return value.length > 0 && value.length <= 128 && value !== "account" && value === userId;
}

function firstRow(data: unknown): ReserveRow | null {
  if (Array.isArray(data)) return (data[0] as ReserveRow | undefined) ?? null;
  if (data && typeof data === "object") return data as ReserveRow;
  return null;
}

function whole(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}
