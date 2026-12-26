import type { LineRow } from "@/app/lib/oak-street";
import { buildRows, type DiffRow, type RevisionTone } from "@/app/lib/revision-diff";

type Tone = RevisionTone;

const EDGE: Record<Tone, string> = {
  added: "border-l-status-added",
  changed: "border-l-status-changed",
  removed: "border-l-status-removed",
  unchanged: "border-l-border",
};

const PILL: Record<Tone, string> = {
  added: "bg-badge-added-bg text-badge-added-fg",
  changed: "bg-badge-changed-bg text-badge-changed-fg",
  removed: "bg-badge-removed-bg text-badge-removed-fg",
  unchanged: "bg-badge-unchanged-bg text-badge-unchanged-fg",
};

export function ScopeDiff({
  lines1,
  lines2,
  leftTitle,
  rightTitle,
  leftTotal,
  rightTotal,
  hideCost,
}: {
  lines1: LineRow[];
  lines2: LineRow[];
  leftTitle: string;
  rightTitle: string;
  leftTotal: string;
  rightTotal: string;
  hideCost: boolean;
}) {
  const rows = buildRows(lines1, lines2);
  const changes = rows.filter((row) => row.tone !== "unchanged");
  const unchanged = rows.filter((row) => row.tone === "unchanged");

  return (
    <section aria-label="Revision comparison" className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">What changed</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            {changes.length === 0
              ? "Nothing in the scope changed from the earlier revision."
              : `${changes.length} ${changes.length === 1 ? "line differs" : "lines differ"} from the earlier revision.`}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <TotalCard title={leftTitle} total={leftTotal} />
          <TotalCard title={rightTitle} total={rightTotal} />
        </div>
      </div>
      {changes.length === 0 ? null : (
        <ul className="overflow-hidden rounded-2xl border border-border bg-card">
          {changes.map((row) => (
            <ChangeRow key={row.key} row={row} hideCost={hideCost} />
          ))}
        </ul>
      )}
      {unchanged.length > 0 ? (
        <details className="rounded-2xl border border-border bg-card">
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-5 text-sm font-medium text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            {unchanged.length} unchanged {unchanged.length === 1 ? "line" : "lines"}
          </summary>
          <ul className="border-t border-border">
            {unchanged.map((row) => (
              <li key={row.key} className="border-b border-border px-5 py-4 last:border-0">
                <p className="font-medium text-foreground">{row.description}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground tabular-nums">
                  {row.rightQty ?? row.leftQty}
                  {row.rightSell ? ` · ${row.rightSell}` : ""}
                  {!hideCost && row.rightCost ? ` · ${row.rightCost}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function TotalCard({ title, total }: { title: string; total: string }) {
  const parts = total.split(" · ");
  return (
    <div className="min-w-[14rem] rounded-2xl border border-border bg-card px-4 py-3">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</p>
      <div className="mt-2 flex flex-col gap-1">
        {parts.map((part) => (
          <p key={part} className="text-sm leading-6 font-medium text-foreground tabular-nums">
            {part}
          </p>
        ))}
      </div>
    </div>
  );
}

function ChangeRow({ row, hideCost }: { row: DiffRow; hideCost: boolean }) {
  const movement =
    row.tone === "added"
      ? "Added to this revision"
      : row.tone === "removed"
        ? "Removed from this revision"
        : row.pill === "Description changed"
          ? "The wording changed. The quantity stayed the same."
          : row.leftQty && row.rightQty
            ? `${row.leftQty} to ${row.rightQty}`
            : "Quantity changed";
  const price =
    row.tone === "removed" ? (row.leftSell ?? "Not priced") : (row.rightSell ?? "Needs a match");
  const cost =
    !hideCost && row.tone !== "removed" && row.rightCost
      ? row.rightCost
      : !hideCost && row.tone === "removed" && row.leftCost
        ? row.leftCost
        : null;
  const detail = [movement, price === "Needs a match" && row.pill === "NEEDS A MATCH" ? null : price, cost]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className={`border-b border-l-4 border-border px-5 py-4 last:border-b-0 ${EDGE[row.tone]}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className={`text-base leading-6 font-medium text-foreground ${row.tone === "removed" ? "line-through decoration-status-removed" : ""}`}>{row.description}</p>
          {row.previousDescription ? <p className="mt-2 text-sm leading-6 text-muted-foreground">Description was “{row.previousDescription}”.</p> : null}
          <p className="mt-2 text-sm leading-6 text-muted-foreground tabular-nums">{detail}</p>
        </div>
        <p className={`inline-flex w-fit shrink-0 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap tabular-nums ${PILL[row.tone]}`}>{row.pill}</p>
      </div>
    </li>
  );
}
