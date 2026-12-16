"use client";

import { ChevronDown } from "lucide-react";
import { AppShell } from "@/app/components/app-shell";
import { DemoToolbar } from "@/app/components/demo-toolbar";
import { HowItWorks } from "@/app/components/how-it-works";
import { KpiStrip } from "@/app/components/kpi-strip";
import { RateCardEditor } from "@/app/components/rate-card-editor";
import { ScopeDiff } from "@/app/components/scope-diff";
import { ScopeIntake } from "@/app/components/scope-intake";
import { formatCents } from "@/app/lib/money";
import type { OakStreet } from "@/app/lib/oak-street";

export function Workspace({
  data,
  mode,
  signedIn,
}: {
  data: OakStreet;
  mode: "demo" | "owner";
  signedIn: boolean;
}) {
  const quoteHref = data.revision2.share_slug ? `/quote/${data.revision2.share_slug}` : null;
  const priced = data.revision2.status === "priced";

  return (
    <AppShell
      active="workspace"
      signedIn={signedIn}
      project={data.revision2.project_name}
      actions={
        <DemoToolbar
          signedIn={signedIn}
          quoteHref={quoteHref}
          showDemoActions={mode === "demo"}
          bidId={data.revision2.id}
        />
      }
    >
      <HowItWorks status={data.revision2.status} lines1={data.lines1} lines2={data.lines2} />
      <main id="diff" className="mx-auto max-w-7xl space-y-6 px-6 py-8">
        <h1 className="sr-only">
          {data.revision2.project_name} — Scope revision {data.revision2.revision}
        </h1>
        <KpiStrip
          sell={data.revision2.sell_total_cents}
          cost={data.revision2.cost_total_cents}
          previousSell={data.revision1.sell_total_cents}
          previousCost={data.revision1.cost_total_cents}
        />
        <ScopeDiff
          lines1={data.lines1}
          lines2={data.lines2}
          hideCost={false}
          leftTitle="Revision 1 (Sent)"
          rightTitle="Revision 2 (Incoming)"
          leftTotal={`Client ${formatCents(data.revision1.sell_total_cents)} · Cost ${formatCents(data.revision1.cost_total_cents)}`}
          rightTotal={
            priced
              ? `Client ${formatCents(data.revision2.sell_total_cents)} · Cost ${formatCents(data.revision2.cost_total_cents)}`
              : "Client — · not priced"
          }
        />
        <div className="space-y-3">
          <details className="group rounded-xl border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
              + Update Revision 2 Scope
              <ChevronDown aria-hidden="true" className="size-4 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-slate-200 px-6 py-5">
              <ScopeIntake bidId={data.revision2.id} />
            </div>
          </details>
          <details className="group rounded-xl border border-slate-200 bg-white">
            <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 [&::-webkit-details-marker]:hidden">
              Riley&apos;s Rate Card ({data.rateItems.length} items)
              <ChevronDown aria-hidden="true" className="size-4 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="border-t border-slate-200 px-6 py-5">
              <RateCardEditor bidId={data.revision2.id} items={data.rateItems} embedded />
            </div>
          </details>
        </div>
      </main>
    </AppShell>
  );
}
