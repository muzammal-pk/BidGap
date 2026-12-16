import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { RateCardManager } from "@/app/components/rate-card-manager";
import { RATE_COLUMNS, type RateItem } from "@/app/lib/oak-street";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — Rate card",
  description: "Private cost and client selling rates used the next time a line is priced.",
};

export default async function RateCardPage() {
  await connection();
  const session = await readSession();
  if (!session) redirect("/sign-in?next=rates");

  const cards = await session.client
    .from("rate_cards")
    .select("id,card_name,trade_name")
    .order("created_at", { ascending: false })
    .limit(1);
  const card = ((cards.data ?? [])[0] ?? null) as { id: string; card_name: string; trade_name: string } | null;
  const itemsResult = card
    ? await session.client.from("rate_card_items").select(RATE_COLUMNS).eq("rate_card_id", card.id).order("task_name", { ascending: true })
    : { data: [] };
  const items = (itemsResult.data ?? []) as RateItem[];

  return <RateCardManager cardName={card?.card_name ?? null} tradeName={card?.trade_name ?? null} items={items} />;
}
