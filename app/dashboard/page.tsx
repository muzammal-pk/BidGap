import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { saveRateCard } from "@/app/actions/account";
import { Alert, Badge, EmptyState, buttonClass, cardClass } from "@/app/components/design";
import { JobCreator } from "@/app/dashboard/job-creator";
import { formatCents, marginPercent } from "@/app/lib/money";
import { readSession } from "@/app/lib/session";

export const metadata: Metadata = {
  title: "BidGap — My jobs",
  description: "Saved BidGap jobs, quoted revenue, and profit margin for the signed-in painter.",
};

type JobRow = {
  id: string;
  project_name: string;
  client_name: string;
  revision: number;
  status: string;
  sell_total_cents: number | null;
  cost_total_cents: number | null;
  previous_bid_id: string | null;
  share_slug: string | null;
  approval_status: string | null;
  created_at: string | null;
};

export default async function DashboardPage() {
  await connection();
  const session = await readSession();
  if (!session) {
    return (
      <section className="mx-auto flex max-w-lg flex-col gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Your painting jobs</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Sign in to see quoted revenue, private profit, and the estimates saved on your account.
          </p>
        </div>
        <Link href="/sign-in?next=dashboard" className={`${buttonClass()} w-fit`}>
          Sign in
        </Link>
        <CloneNote signedIn={false} />
      </section>
    );
  }

  const cards = await session.client.from("rate_cards").select("id").limit(1);
  const hasRateCard = (cards.data ?? []).length > 0;
  const result = await session.client
    .from("bids")
    .select("id,project_name,client_name,revision,status,sell_total_cents,cost_total_cents,previous_bid_id,share_slug,approval_status,created_at")
    .order("created_at", { ascending: false });
  const bids = (result.data ?? []) as JobRow[];
  const pointed = new Set(bids.map((bid) => bid.previous_bid_id).filter(Boolean));
  const tips = bids.filter((bid) => !pointed.has(bid.id));
  const priced = tips.filter((bid) => bid.sell_total_cents !== null && bid.cost_total_cents !== null && bid.sell_total_cents > 0);
  const revenue = priced.reduce((sum, bid) => sum + (bid.sell_total_cents ?? 0), 0);
  const profit = priced.reduce((sum, bid) => sum + ((bid.sell_total_cents ?? 0) - (bid.cost_total_cents ?? 0)), 0);
  const average =
    priced.length === 0
      ? null
      : priced.reduce((sum, bid) => sum + ((bid.sell_total_cents! - bid.cost_total_cents!) / bid.sell_total_cents!) * 100, 0) /
        priced.length;
  const active = tips.filter((bid) => bid.approval_status !== "approved" && (bid.status === "incoming" || bid.status === "priced")).length;
  const pending = tips.filter((bid) => bid.status === "priced" && bid.approval_status !== "approved").length;
  const welcome = session.name?.trim() ? `Welcome back, ${session.name.trim()}` : "Welcome back";
  const latest = tips[0];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{welcome}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Quoted prices and your private profit for the latest revision of each job. Client links never include your cost.
          </p>
        </div>
        <Link href="#new-job" className={`${buttonClass()} w-fit`}>
          Create New Job
        </Link>
      </section>

      {result.error ? (
        <Alert tone="error" title="Jobs did not load">
          The account could not be read ({result.error.code}). Totals are hidden until the list loads.
        </Alert>
      ) : (
        <>
          <section aria-label="Account totals" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              title="Total quoted revenue"
              value={priced.length === 0 ? "—" : formatCents(revenue)}
              note={priced.length === 0 ? "No priced jobs yet" : "Latest revision of each priced job"}
            />
            <Metric
              title="Protected net profit"
              value={priced.length === 0 ? "—" : formatCents(profit)}
              note={average === null ? "No priced jobs yet" : `${average.toFixed(1)}% average margin · hidden from the client`}
              tone="profit"
            />
            <Metric title="Active jobs" value={String(active)} note="Still in progress" />
            <Metric title="Pending quotations" value={String(pending)} note="Priced, not yet accepted" />
          </section>

          {tips.length === 0 ? (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
              <div className="flex flex-col gap-4">
                <EmptyState title="No jobs yet" action={<a href="#new-job" className={buttonClass()}>Create New Job</a>}>
                  Start with sample painting rates, a blank rate card, or prices you type on the lines. A line stays unpriced until you enter a price.
                </EmptyState>
                <FirstVisit hasRateCard={hasRateCard} />
              </div>
              <JobCreator
                hasRateCard={hasRateCard}
                tips={[]}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_22rem]">
              <JobsTable jobs={tips} />
              <div className="flex flex-col gap-4">
                <QuickActions latest={latest} />
                <JobCreator
                  hasRateCard={hasRateCard}
                  tips={tips.map((bid) => ({ id: bid.id, label: `${bid.project_name} · revision ${bid.revision}` }))}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Metric({ title, value, note, tone = "default" }: { title: string; value: string; note: string; tone?: "default" | "profit" }) {
  return (
    <article className={cardClass("px-4 py-4")}>
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <p className={`mt-2 text-3xl font-semibold tracking-tight tabular-nums ${tone === "profit" ? "text-success" : "text-foreground"}`}>{value}</p>
      <p className="mt-2 text-sm leading-5 text-muted-foreground">{note}</p>
    </article>
  );
}

function JobsTable({ jobs }: { jobs: JobRow[] }) {
  return (
    <section id="jobs" className={`${cardClass("scroll-mt-24 overflow-hidden")}`}>
      <div className="border-b border-border px-4 py-4 sm:px-5">
        <h2 className="text-base font-semibold">Recent jobs</h2>
        <p className="mt-1 text-sm text-muted-foreground">Latest revision only. Profit is for you, not the client.</p>
      </div>
      <div className="hidden xl:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th scope="col" className="px-4 py-3 font-medium sm:px-5">Project</th>
              <th scope="col" className="px-4 py-3 font-medium">Client</th>
              <th scope="col" className="px-4 py-3 font-medium">Quoted</th>
              <th scope="col" className="px-4 py-3 font-medium">Profit</th>
              <th scope="col" className="px-4 py-3 font-medium">Status</th>
              <th scope="col" className="px-4 py-3 font-medium">Created</th>
              <th scope="col" className="px-4 py-3 font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((bid) => (
              <tr key={bid.id} className="border-b border-border last:border-0">
                <th scope="row" className="min-w-40 px-4 py-3 font-semibold whitespace-nowrap text-foreground sm:px-5">
                  {bid.project_name}
                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{revisionLabel(bid)}</span>
                </th>
                <td className="px-4 py-3">{bid.client_name}</td>
                <td className="px-4 py-3 font-medium tabular-nums">{formatCents(bid.sell_total_cents)}</td>
                <td className="px-4 py-3">
                  <Profit bid={bid} />
                </td>
                <td className="px-4 py-3">
                  <StatusMarks bid={bid} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatCreated(bid.created_at)}</td>
                <td className="px-4 py-3">
                  <JobLinks bid={bid} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-3 p-4 xl:hidden">
        {jobs.map((bid) => (
          <li key={bid.id} className="rounded-lg border border-border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{bid.project_name}</p>
                <p className="text-sm text-muted-foreground">{bid.client_name}</p>
                <p className="text-xs text-muted-foreground">{revisionLabel(bid)}</p>
              </div>
              <StatusMarks bid={bid} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Quoted</dt>
                <dd className="font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Profit</dt>
                <dd>
                  <Profit bid={bid} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Created</dt>
                <dd>{formatCreated(bid.created_at)}</dd>
              </div>
            </dl>
            <div className="mt-3">
              <JobLinks bid={bid} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Profit({ bid }: { bid: JobRow }) {
  if (bid.sell_total_cents === null || bid.cost_total_cents === null || bid.sell_total_cents <= 0) {
    return <span className="text-muted-foreground">—</span>;
  }
  const profit = bid.sell_total_cents - bid.cost_total_cents;
  return (
    <span className="text-success">
      <span className="font-semibold tabular-nums">{formatCents(profit)}</span>
      <span className="mt-0.5 block text-xs text-muted-foreground">{marginPercent(bid.cost_total_cents, bid.sell_total_cents)} margin</span>
    </span>
  );
}

function StatusMarks({ bid }: { bid: JobRow }) {
  const marks = statusMarks(bid);
  return (
    <div className="flex flex-wrap gap-1">
      {marks.map((mark) => (
        <Badge key={mark.tone} tone={mark.tone}>
          {mark.label}
        </Badge>
      ))}
    </div>
  );
}

function statusMarks(bid: JobRow): Array<{ tone: "draft" | "pending" | "priced" | "approved"; label: string }> {
  if (bid.approval_status === "approved") return [{ tone: "approved", label: "Approved" }];
  if (bid.status === "priced") return [{ tone: "priced", label: "Priced" }, { tone: "pending", label: "Pending" }];
  if (bid.status === "sent") return [{ tone: "priced", label: "Priced" }];
  return [{ tone: "draft", label: "Draft" }];
}

function JobLinks({ bid }: { bid: JobRow }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <Link href={`/b/${bid.id}`} className={buttonClass("secondary")}>
        View
      </Link>
      {bid.share_slug ? (
        <Link href={`/quote/${bid.share_slug}`} className={`${buttonClass("ghost")} px-2`}>
          Client link
        </Link>
      ) : null}
    </div>
  );
}

function QuickActions({ latest }: { latest: JobRow | undefined }) {
  return (
    <section className={cardClass("p-4")} aria-label="Quick actions">
      <h2 className="text-sm font-semibold">Quick actions</h2>
      <div className="mt-3 flex flex-col gap-2">
        <Link href="#new-job" className={buttonClass()}>
          Create New Job
        </Link>
        {latest ? (
          <Link href={`/b/${latest.id}`} className={buttonClass("secondary")}>
            Open {latest.project_name}
          </Link>
        ) : null}
        {latest?.share_slug ? (
          <Link href={`/quote/${latest.share_slug}`} className={buttonClass("secondary")}>
            Open client quote
          </Link>
        ) : null}
      </div>
      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Saving a rate does not change a price already on a quote. Repricing stays a separate confirmation.
      </p>
    </section>
  );
}

function FirstVisit({ hasRateCard }: { hasRateCard: boolean }) {
  return (
    <section className={cardClass("p-5")}>
      <h2 className="text-base font-semibold">How the first estimate works</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
        <li>Name the project and the client.</li>
        <li>
          {hasRateCard
            ? "Use the rate card already on your account, or start from the sample, a blank card, or prices you type."
            : "You do not need a finished rate card. Pick sample painting rates, a blank card, or type prices while you add lines."}
        </li>
        <li>Leave a line blank when you do not know the price. It stays unpriced until you enter one.</li>
      </ol>
      <div className="mt-4">
        <CloneNote signedIn />
      </div>
    </section>
  );
}

function CloneNote({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-muted/60 px-4 py-3">
      <p className="text-sm leading-6 text-muted-foreground">
        Optional: copy the Oak Street practice job onto this account. The shared demo on the home page stays as it is.
      </p>
      {signedIn ? (
        <form action={saveRateCard} className="mt-3">
          <button type="submit" className={buttonClass("secondary")}>
            Copy Oak Street practice job
          </button>
        </form>
      ) : (
        <Link href="/sign-in?next=clone" className={`${buttonClass("secondary")} mt-3`}>
          Copy Oak Street practice job
        </Link>
      )}
    </div>
  );
}

function revisionLabel(bid: JobRow) {
  return bid.previous_bid_id ? `Revision ${bid.revision}` : "Original estimate";
}

function formatCreated(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
}
