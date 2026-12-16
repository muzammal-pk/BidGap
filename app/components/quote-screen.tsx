import Link from "next/link";
import { ApproveForm } from "@/app/components/approve-form";
import { LogoMark } from "@/app/components/logo-mark";
import { ProofPanel } from "@/app/components/proof-panel";
import { studioCard } from "@/app/components/ui";
import { formatCents } from "@/app/lib/money";
import type { QuoteBid, QuoteLine, QuoteLoad } from "@/app/lib/quote";

export function QuoteScreen({ result }: { result: QuoteLoad }) {
  const title =
    result.kind === "ok" ? `${result.bid.project_name} — Client change order` : "Client change order";
  const slug = "slug" in result ? result.slug : null;

  return (
    <>
      <a
        href="#quote"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-20 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to client quote
      </a>
      <header className="sticky top-0 z-10 h-16 border-b border-slate-200 bg-white px-6 print:hidden">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <LogoMark />
            <p className="text-base font-bold text-slate-900">BidGap</p>
            <h1 className="truncate text-sm font-medium text-slate-500">{title}</h1>
          </div>
          <Link
            href="/"
            className="inline-flex h-9 shrink-0 items-center rounded-md border border-slate-200 bg-white px-3 text-sm font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Painter workspace
          </Link>
        </div>
      </header>
      <main id="quote" className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        {result.kind === "empty" ? <EmptyQuote /> : null}
        {result.kind === "unavailable" ? <Notice title="The quote is unavailable" body={result.message} /> : null}
        {result.kind === "missing" ? (
          <Notice
            title="No quote uses this link"
            body="Northline Builders does not have a client quote at this address. Ask the painter for the share link."
          />
        ) : null}
        {result.kind === "failed" ? <Notice title="The quote did not load" body={result.message} /> : null}
        {result.kind === "ok" ? <QuoteDocument bid={result.bid} slug={result.slug} /> : null}
        {slug ? (
          <div className="print:hidden lg:sticky lg:top-24 lg:self-start">
            <ProofPanel slug={slug} />
          </div>
        ) : null}
      </main>
    </>
  );
}

function EmptyQuote() {
  return (
    <Notice
      title="This quote link has no share code"
      body="The address needs the share code Northline Builders was sent, such as oak-street-rev-2."
    />
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <section className={`${studioCard} p-6 lg:col-span-2`}>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm">{body}</p>
    </section>
  );
}

function QuoteDocument({ bid, slug }: { bid: QuoteBid; slug: string }) {
  const priced = bid.sell_total_cents !== null;
  const approved = bid.approval_status === "approved" && bid.approver_name;
  return (
    <section aria-labelledby="quote-lines" className={`${studioCard} p-6 print:shadow-none`}>
      <div className="flex flex-col gap-6">
        <div className="flex items-start justify-between gap-6">
          <div>
            <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Client change-order proposal</p>
            <p className="mt-2 text-sm text-slate-600">
              Prepared for {bid.client_name}. Revision {bid.revision}.
            </p>
          </div>
          <p className="text-right text-3xl font-semibold text-slate-900 tabular-nums">
            {priced ? formatCents(bid.sell_total_cents) : "Not priced"}
          </p>
        </div>
        {approved ? (
          <p className="w-fit rounded-md border-2 border-dashed border-status-added px-4 py-2 text-sm font-semibold tracking-wide text-badge-added-fg uppercase">
            Approved by {bid.approver_name}.
          </p>
        ) : (
          <ApproveForm slug={slug} />
        )}
        <h2 id="quote-lines" className="text-sm font-semibold">
          Scope lines
        </h2>
        <div className="overflow-x-auto rounded-md border border-border">
          <table aria-labelledby="quote-lines" className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="text-[13px] text-muted-foreground">
                <th scope="col" className="px-3 py-2 font-medium">
                  Description
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Quantity
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {bid.lines.map((line) => (
                <QuoteRow key={line.line_id} line={line} />
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border">
                <th scope="row" className="px-3 py-2">
                  Client total
                </th>
                <td className="px-3 py-2" />
                <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
}

function QuoteRow({ line }: { line: QuoteLine }) {
  return (
    <tr className="border-t border-border">
      <th scope="row" className="px-3 py-2 text-sm font-semibold text-slate-800">
        {line.description}
      </th>
      <td className="px-3 py-2 font-mono text-sm whitespace-nowrap text-slate-800">
        {formatQuantity(line.quantity)} {line.unit_label}
      </td>
      <td className="px-3 py-2 text-right font-mono text-sm font-semibold whitespace-nowrap text-slate-900">{formatCents(line.line_sell_cents)}</td>
    </tr>
  );
}

function formatQuantity(value: number | string): string {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return String(value);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(number);
}
