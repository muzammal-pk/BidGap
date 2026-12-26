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

function proofRequested(value: string | string[] | undefined): boolean {
  if (Array.isArray(value)) return value.includes("1");
  return value === "1";
}

export default async function QuotePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ proof?: string | string[] }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const result = await loadQuote(slug);
  return <QuoteScreen result={result} showProof={proofRequested(query.proof)} />;
}
