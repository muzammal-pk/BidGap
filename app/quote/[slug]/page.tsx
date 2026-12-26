import type { Metadata } from "next";
import { QuoteScreen } from "@/app/components/quote-screen";
import { loadQuote } from "@/app/lib/quote";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await loadQuote(slug);
  const title =
    result.kind === "ok" ? `${result.bid.project_name} — Client quote` : "BidGap — Client quote";
  return {
    title,
    description: "Customer-facing quotation for a shared BidGap project.",
  };
}

export default async function QuotePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await loadQuote(slug);
  return <QuoteScreen result={result} />;
}
