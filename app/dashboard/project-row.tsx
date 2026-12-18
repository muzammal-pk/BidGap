import Link from "next/link";
import { Badge, buttonClass } from "@/app/components/design";
import { formatCents, marginPercent } from "@/app/lib/money";
import { formatCreated, revisionLabel, statusMarks, type JobRow } from "@/app/dashboard/load-jobs";

export function ProjectRow({ bid }: { bid: JobRow }) {
  const marks = statusMarks(bid);
  return (
    <li className="flex flex-col gap-4 border-b border-border px-5 py-5 last:border-0 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="text-base font-semibold text-foreground">{bid.project_name}</p>
        <p className="mt-1 text-sm text-muted-foreground">{bid.client_name}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {revisionLabel(bid)} · {formatCreated(bid.created_at)}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 lg:justify-end">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Quoted</p>
          <p className="mt-1 text-base font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</p>
        </div>
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Profit</p>
          <p className="mt-1">
            <Profit bid={bid} />
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {marks.map((mark) => (
            <Badge key={mark.tone} tone={mark.tone}>
              {mark.label}
            </Badge>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/b/${bid.id}`} className={buttonClass("secondary")}>
            View
          </Link>
          {bid.share_slug ? (
            <Link href={`/quote/${bid.share_slug}`} className={buttonClass("ghost")}>
              Client link
            </Link>
          ) : null}
        </div>
      </div>
    </li>
  );
}

function Profit({ bid }: { bid: JobRow }) {
  if (bid.sell_total_cents === null || bid.cost_total_cents === null || bid.sell_total_cents <= 0) {
    return <span className="text-muted-foreground">—</span>;
  }
  const profit = bid.sell_total_cents - bid.cost_total_cents;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="font-semibold text-success tabular-nums">{formatCents(profit)}</span>
      <span className="text-sm text-muted-foreground">{marginPercent(bid.cost_total_cents, bid.sell_total_cents)} margin</span>
    </span>
  );
}
