import Link from "next/link";
import { ApproveForm } from "@/app/components/approve-form";
import { Badge, cardClass } from "@/app/components/design";
import { LogoMark } from "@/app/components/logo-mark";
import { ProofPanel } from "@/app/components/proof-panel";
import { formatCents } from "@/app/lib/money";
import { painterWorkspaceHref, type QuoteBid, type QuoteLine, type QuoteLoad } from "@/app/lib/quote";

export function QuoteScreen({ result, showProof = false }: { result: QuoteLoad; showProof?: boolean }) {
  const slug = "slug" in result ? result.slug : null;
  const workspaceHref = painterWorkspaceHref(result);

  return (
    <div className="min-h-dvh bg-canvas text-base text-foreground">
      <a
        href="#quote"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-20 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:text-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to quotation
      </a>
      <header className="bg-navy text-on-navy print:bg-white print:text-foreground">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <LogoMark className="size-7" />
            <div>
              <p className="text-base font-semibold">BidGap</p>
              <p className="text-xs text-navy-muted print:text-muted-foreground">Client quotation</p>
            </div>
          </div>
          <Link
            href={workspaceHref}
            className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-navy-muted underline-offset-4 hover:text-on-navy hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring print:hidden"
          >
            Painter workspace
          </Link>
        </div>
      </header>
      <main id="quote" className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-10">
        {result.kind === "empty" ? (
          <Notice title="This quotation link has no share code" body="The address needs the share code you were sent, such as oak-street-rev-2." />
        ) : null}
        {result.kind === "unavailable" ? <Notice title="The quotation is unavailable" body={result.message} /> : null}
        {result.kind === "missing" ? (
          <Notice title="No quotation uses this link" body="Ask the painter for the share link. This address does not have a quotation." />
        ) : null}
        {result.kind === "failed" ? <Notice title="The quotation did not load" body={result.message} /> : null}
        {result.kind === "ok" ? <QuoteDocument bid={result.bid} slug={result.slug} /> : null}
        {slug && showProof ? (
          <div className="print:hidden">
            <p className="mb-2 text-sm text-muted-foreground">Technical check. This is not part of the quotation.</p>
            <ProofPanel slug={slug} />
          </div>
        ) : null}
      </main>
    </div>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <section className={cardClass("px-5 py-8 sm:px-8")}>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{body}</p>
    </section>
  );
}

function QuoteDocument({ bid, slug }: { bid: QuoteBid; slug: string }) {
  const priced = bid.sell_total_cents !== null;
  const revised = bid.revision > 1;
  const acknowledged = bid.approval_status === "approved" && bid.approver_name;
  const mark = quoteMark(bid);

  return (
    <article className={cardClass("overflow-hidden")}>
      <div className="border-b border-border px-5 py-6 sm:px-8 sm:py-8">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          {revised ? "Revised quotation" : "Quotation"}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">{bid.project_name}</h1>
        <p className="mt-2 text-base text-muted-foreground">Prepared for {bid.client_name}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone={mark.tone}>{mark.label}</Badge>
          <span className="text-sm text-muted-foreground">Revision {bid.revision}</span>
        </div>
        {revised ? (
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            This is revision {bid.revision} of the quotation. The scope below is the current scope on this link.
          </p>
        ) : (
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            This quotation lists the current scope and the customer-facing prices for this project.
          </p>
        )}
      </div>

      <div className="border-b border-border bg-muted/40 px-5 py-6 sm:px-8">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Quotation total</p>
        <p className="mt-2 text-4xl font-semibold tracking-tight text-brand tabular-nums">
          {priced ? formatCents(bid.sell_total_cents) : "Not priced"}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">Customer-facing total for the scope on this link.</p>
      </div>

      <section aria-labelledby="quote-lines" className="px-5 py-6 sm:px-8">
        <h2 id="quote-lines" className="text-lg font-semibold tracking-tight">
          Scope of work
        </h2>
        <ul className="mt-4 divide-y divide-border sm:hidden">
          {bid.lines.map((line) => (
            <li key={line.line_id} className="py-3">
              <p className="font-semibold">{line.description}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatQuantity(line.quantity)} {unitName(line.unit_label)}
                {line.unit_sell_cents === null ? "" : ` at ${formatCents(line.unit_sell_cents)}`}
              </p>
              <p className="mt-1 text-right font-semibold tabular-nums">{formatCents(line.line_sell_cents)}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 hidden overflow-hidden rounded-xl border border-border sm:block">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Current scope and client prices</caption>
            <thead>
              <tr className="border-b border-border bg-muted/50 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="px-4 py-3 font-semibold">Work</th>
                <th scope="col" className="px-4 py-3 font-semibold">Quantity</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Unit price</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {bid.lines.map((line) => (
                <QuoteRow key={line.line_id} line={line} />
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-muted/30">
                <th scope="row" colSpan={3} className="px-4 py-3 text-right font-semibold">
                  Quotation total
                </th>
                <td className="px-4 py-3 text-right text-base font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="mt-3 text-right text-sm text-muted-foreground sm:hidden">
          Quotation total <span className="ml-2 font-semibold text-foreground tabular-nums">{formatCents(bid.sell_total_cents)}</span>
        </p>
      </section>

      <section aria-labelledby="acknowledgement" className="border-t border-border px-5 py-6 sm:px-8">
        <h2 id="acknowledgement" className="text-lg font-semibold tracking-tight">
          Response
        </h2>
        {acknowledged ? (
          <div className="mt-3">
            <p className="text-sm leading-6">Acknowledged by {bid.approver_name}.</p>
            {bid.approved_at ? <p className="mt-1 text-sm text-muted-foreground">{formatAcknowledged(bid.approved_at)}</p> : null}
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              This records a name on the share link. It does not verify identity, and it is not a signed or binding approval.
            </p>
          </div>
        ) : priced ? (
          <div className="mt-3">
            <ApproveForm slug={slug} />
          </div>
        ) : (
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Acknowledgement opens after this quotation is priced.
          </p>
        )}
      </section>
    </article>
  );
}

function QuoteRow({ line }: { line: QuoteLine }) {
  return (
    <tr className="border-t border-border">
      <th scope="row" className="px-4 py-3 font-medium">{line.description}</th>
      <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
        {formatQuantity(line.quantity)} {unitName(line.unit_label)}
      </td>
      <td className="px-4 py-3 text-right tabular-nums">{formatCents(line.unit_sell_cents)}</td>
      <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatCents(line.line_sell_cents)}</td>
    </tr>
  );
}

function quoteMark(bid: QuoteBid): { tone: "draft" | "pending" | "priced" | "approved"; label: string } {
  if (bid.approval_status === "approved" && bid.approver_name) return { tone: "approved", label: "Acknowledged" };
  if (bid.sell_total_cents === null || bid.status === "incoming") return { tone: "draft", label: "Not priced yet" };
  if (bid.status === "priced") return { tone: "pending", label: "Awaiting acknowledgement" };
  return { tone: "priced", label: "Sent" };
}

function unitName(unit: string): string {
  if (unit === "sqft") return "sq ft";
  if (unit === "lnft") return "lin ft";
  return unit;
}

function formatQuantity(value: number | string): string {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return String(value);
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(number);
}

function formatAcknowledged(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const formatted = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
  return `Recorded ${formatted}`;
}
