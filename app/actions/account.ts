"use server";

import { redirect } from "next/navigation";
import { cloneDemoForSession } from "@/app/lib/clone-demo";

export async function saveRateCard(): Promise<void> {
  const result = await cloneDemoForSession();
  if (!result.ok) {
    redirect(`/sign-in?next=clone&error=${encodeURIComponent(result.message)}`);
  }
  redirect(`/b/${result.bidId}`);
}
