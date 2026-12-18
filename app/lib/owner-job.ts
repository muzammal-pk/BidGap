import { connection } from "next/server";
import { loadOwnedJob } from "@/app/lib/owned-job";
import { readSession } from "@/app/lib/session";
import type { OakStreet } from "@/app/lib/oak-street";

export async function loadOwnerJob(bidId: string): Promise<
  { ok: true; data: OakStreet } | { ok: false; message: string; signedOut?: boolean }
> {
  await connection();
  const session = await readSession();
  if (!session) {
    return { ok: false, signedOut: true, message: "Sign in to open this rate card." };
  }
  return loadOwnedJob(session, bidId);
}
