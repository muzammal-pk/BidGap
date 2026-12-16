import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-plus-jakarta",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: "BidGap — Oak Street scope revision 2",
  description:
    "Riley Cho prices only the gap between the sent Oak Street bid and Northline Builders revision 2.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrains.variable} h-full`}>
      <body className="min-h-full bg-slate-50 font-sans text-sm text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
