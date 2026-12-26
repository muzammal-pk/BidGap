import type { Metadata } from "next";
import { QuoteScreen } from "@/app/components/quote-screen";

export const metadata: Metadata = {
  title: "BidGap — Client quote",
  description: "A share link needs a code before the client can open the quotation.",
};

export default function EmptyQuotePage() {
  return <QuoteScreen result={{ kind: "empty" }} />;
}
