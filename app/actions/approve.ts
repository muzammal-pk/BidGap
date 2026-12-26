"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/app/lib/admin";
import type { DemoActionState } from "@/app/actions/demo";

export async function approveQuote(
  _previous: DemoActionState,
  formData: FormData,
): Promise<DemoActionState> {
  const slug = String(formData.get("slug") ?? "").trim();
  const approver = String(formData.get("approver") ?? "").replace(/\s+/g, " ").trim();
  if (slug.length < 1 || slug.length > 80) {
    return { tone: "error", message: "This quote link has no share code." };
  }
  if (approver.length < 2 || approver.length > 80) {
    return { tone: "error", message: "Enter the name to show on the approval, 2 to 80 characters." };
  }

  const admin = adminClient();
  const current = await admin.from("bids").select("id,is_demo,status,sell_total_cents").eq("share_slug", slug).maybeSingle();
  if (current.error || !current.data) {
    return { tone: "error", message: "This revision could not be approved from that link." };
  }
  if (current.data.status !== "priced" || current.data.sell_total_cents === null) {
    return { tone: "error", message: "This quotation is not priced yet." };
  }

  const result = await admin.rpc("approve_shared_bid", { target_slug: slug, approver });
  if (result.error) {
    return { tone: "error", message: "This revision could not be approved from that link." };
  }

  const bid = current;
  revalidatePath(`/quote/${slug}`);
  revalidatePath("/dashboard");
  if (bid.data?.is_demo) revalidatePath("/demo");
  else if (bid.data?.id) revalidatePath(`/b/${bid.data.id}`);

  return {
    tone: "status",
    message: `Recorded ${approver} on this quotation. This name is not a verified signature.`,
  };
}
