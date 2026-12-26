import Link from "next/link";
import { DeleteJobButton } from "@/app/components/delete-job-button";
import { Badge, buttonClass, cardClass } from "@/app/components/design";
import { formatCreated, revisionLabel, statusMarks, type JobRow } from "@/app/dashboard/load-jobs";
import { formatCents, marginPercent } from "@/app/lib/money";

export function RecordList({
  records,
  emptyTitle,
  emptyBody,
}: {
  records: JobRow[];
  emptyTitle: string;
  emptyBody: string;
}) {
  if (records.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-10">
        <h2 className="text-lg font-semibold">{emptyTitle}</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{emptyBody}</p>
      </section>
    );
  }

  return (
    <>
      <div className={`${cardClass("hidden overflow-hidden xl:block")}`}>
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_8.5rem_8.5rem_9.5rem_auto] gap-4 border-b border-border bg-muted/50 px-5 py-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <span>Project</span>
          <span>Client</span>
          <span>Status</span>
          <span>Quoted</span>
          <span>Profit</span>
          <span className="text-right">Actions</span>
        </div>
        <ul>
          {records.map((bid) => (
            <li key={bid.id} className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_8.5rem_8.5rem_9.5rem_auto] items-center gap-4 border-b border-border px-5 py-4 last:border-0 hover:bg-muted/30">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{bid.project_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {revisionLabel(bid)} · Created {formatCreated(bid.created_at)}
                </p>
              </div>
              <p className="truncate text-sm text-foreground">{bid.client_name}</p>
              <StatusMarks bid={bid} />
              <p className="text-sm font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</p>
              <Profit bid={bid} />
              <RowActions bid={bid} />
            </li>
          ))}
        </ul>
      </div>

      <ul className="grid grid-cols-1 gap-3 xl:hidden">
        {records.map((bid) => (
          <li key={bid.id} className={cardClass("px-4 py-4")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{bid.project_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{bid.client_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {revisionLabel(bid)} · Created {formatCreated(bid.created_at)}
                </p>
              </div>
              <StatusMarks bid={bid} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Quoted</dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Profit</dt>
                <dd className="mt-1">
                  <Profit bid={bid} />
                </dd>
              </div>
            </dl>
            <div className="mt-4">
              <RowActions bid={bid} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function StatusMarks({ bid }: { bid: JobRow }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {statusMarks(bid).map((mark) => (
        <Badge key={mark.tone} tone={mark.tone}>
          {mark.label}
        </Badge>
      ))}
    </div>
  );
}

function Profit({ bid }: { bid: JobRow }) {
  if (bid.sell_total_cents === null || bid.cost_total_cents === null || bid.sell_total_cents <= 0) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  const profit = bid.sell_total_cents - bid.cost_total_cents;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-sm font-semibold text-success tabular-nums">{formatCents(profit)}</span>
      <span className="text-xs text-muted-foreground">{marginPercent(bid.cost_total_cents, bid.sell_total_cents)}</span>
    </span>
  );
}

function RowActions({ bid }: { bid: JobRow }) {
  return (
    <div className="flex flex-wrap items-center gap-2 xl:justify-end">
      <Link href={`/b/${bid.id}`} className={buttonClass("secondary")}>
        View
      </Link>
      {bid.share_slug ? (
        <Link href={`/quote/${bid.share_slug}`} className={buttonClass("ghost")}>
          Client link
        </Link>
      ) : null}
      <DeleteJobButton bidId={bid.id} projectName={bid.project_name} />
    </div>
  );
}
