import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { saveRateCard } from "@/app/actions/account";
import { Alert, Badge, buttonClass, cardClass } from "@/app/components/design";
import { FirstRunGuide } from "@/app/dashboard/first-run";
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
  if (!session) redirect("/sign-in?next=dashboard");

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
  const displayName = accountName(session.name);
  const firstVisit = tips.length === 0 && !result.error;

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            {firstVisit ? (displayName ? `Welcome, ${displayName}` : "Welcome to BidGap") : displayName ? `Welcome back, ${displayName}` : "Welcome back"}
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            {firstVisit
              ? "Set your rates, create an estimate, then share the quotation. Clients never see your cost."
              : "The latest revision of each project. Your profit stays on this account."}
          </p>
          {session.email ? <p className="mt-2 text-sm text-muted-foreground md:hidden">{session.email}</p> : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="#new-job" className={`${buttonClass()} w-fit`}>
            {firstVisit ? "Create first estimate" : "Create New Job"}
          </Link>
          {firstVisit ? (
            <Link href="/dashboard/rates" className={`${buttonClass("secondary")} w-fit`}>
              Set up rate card
            </Link>
          ) : null}
        </div>
      </section>

      {result.error ? (
        <Alert tone="error" title="Jobs did not load">
          The account could not be read ({result.error.code}). Totals are hidden until the list loads.
        </Alert>
      ) : (
        <>
          {tips.length > 0 ? <section aria-label="Account totals" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              title="Total quoted revenue"
              value={priced.length === 0 ? "—" : formatCents(revenue)}
              note={priced.length === 0 ? "No priced jobs yet" : "Latest revision of each priced job"}
            />
            <Metric
              title="Protected net profit"
              value={priced.length === 0 ? "—" : formatCents(profit)}
              note={average === null ? "No priced jobs yet" : `${average.toFixed(1)}% average margin`}
              tone="profit"
            />
            <Metric title="Active jobs" value={String(active)} note="Still in progress" />
            <Metric title="Pending quotations" value={String(pending)} note="Priced, waiting on the client" />
          </section> : null}

          {tips.length === 0 ? (
            <div className="flex flex-col gap-8">
              <FirstRunGuide />
              <JobCreator hasRateCard={hasRateCard} tips={[]} />
              <CloneNote signedIn />
            </div>
          ) : (
            <div className="flex flex-col gap-10">
              <JobsTable jobs={tips} />
              <JobCreator
                hasRateCard={hasRateCard}
                tips={tips.map((bid) => ({ id: bid.id, label: `${bid.project_name} · revision ${bid.revision}` }))}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Metric({ title, value, note, tone = "default" }: { title: string; value: string; note: string; tone?: "default" | "profit" }) {
  return (
    <article className={cardClass("flex min-h-40 flex-col px-6 py-6")}>
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <p className={`mt-6 text-4xl font-semibold tracking-tight tabular-nums ${tone === "profit" ? "text-success" : "text-foreground"}`}>{value}</p>
      <p className="mt-auto pt-4 text-sm leading-6 text-muted-foreground">{note}</p>
    </article>
  );
}

function JobsTable({ jobs }: { jobs: JobRow[] }) {
  return (
    <section id="jobs" className="scroll-mt-24">
      <div className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight">Recent projects</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">Latest revision of each project. Profit stays on your account.</p>
      </div>
      <div className={`${cardClass("hidden overflow-hidden xl:block")}`}>
        <div className="grid grid-cols-[minmax(0,1.6fr)_8.5rem_14rem_minmax(9rem,auto)_auto] items-center gap-4 border-b border-border px-6 py-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          <span>Project</span>
          <span>Quoted</span>
          <span>Profit</span>
          <span>Status</span>
          <span className="sr-only">Actions</span>
        </div>
        <ul>
          {jobs.map((bid) => (
            <li key={bid.id} className="grid grid-cols-[minmax(0,1.6fr)_8.5rem_14rem_minmax(9rem,auto)_auto] items-center gap-4 border-b border-border px-6 py-5 last:border-0 hover:bg-muted/40">
              <div className="min-w-0">
                <p className="text-base font-semibold text-foreground">{bid.project_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {bid.client_name} · {revisionLabel(bid)} · {formatCreated(bid.created_at)}
                </p>
              </div>
              <p className="text-base font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</p>
              <Profit bid={bid} />
              <StatusMarks bid={bid} />
              <JobLinks bid={bid} />
            </li>
          ))}
        </ul>
      </div>
      <ul className="flex flex-col gap-4 xl:hidden">
        {jobs.map((bid) => (
          <li key={bid.id} className={cardClass("p-5")}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold">{bid.project_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{bid.client_name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{revisionLabel(bid)}</p>
              </div>
              <StatusMarks bid={bid} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Quoted</dt>
                <dd className="mt-1 text-base font-semibold tabular-nums">{formatCents(bid.sell_total_cents)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Profit</dt>
                <dd className="mt-1">
                  <Profit bid={bid} />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Created</dt>
                <dd className="mt-1">{formatCreated(bid.created_at)}</dd>
              </div>
            </dl>
            <div className="mt-5">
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
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="font-semibold text-success tabular-nums">{formatCents(profit)}</span>
      <span className="text-sm text-muted-foreground">{marginPercent(bid.cost_total_cents, bid.sell_total_cents)} margin</span>
    </span>
  );
}

function StatusMarks({ bid }: { bid: JobRow }) {
  const marks = statusMarks(bid);
  return (
    <div className="flex flex-wrap gap-1.5">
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
  );
}

function accountName(name: string | null) {
  const trimmed = name?.trim() ?? "";
  if (!trimmed || /^(admin|user|authenticated|account|test)$/i.test(trimmed)) return null;
  return trimmed;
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
