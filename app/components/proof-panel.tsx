"use client";

import { useEffect, useState } from "react";
import { studioCard } from "@/app/components/ui";
import { anonClient } from "@/app/lib/anon";

type Packed = {
  status: number;
  code: string | null;
  body: unknown;
};

type ProofState = {
  view: Packed | null;
  cost: Packed | null;
  message: string;
};

function pack(result: {
  data: unknown;
  error: { code?: string; message?: string; details?: string | null; hint?: string | null } | null;
  status: number;
}): Packed {
  if (result.error) {
    return {
      status: result.status,
      code: result.error.code ?? null,
      body: {
        code: result.error.code ?? null,
        message: result.error.message ?? null,
        details: result.error.details ?? null,
        hint: result.error.hint ?? null,
      },
    };
  }
  return { status: result.status, code: null, body: result.data };
}

export function ProofPanel({ slug }: { slug: string }) {
  const [state, setState] = useState<ProofState>({
    view: null,
    cost: null,
    message: "Reading the signed-out database response…",
  });

  useEffect(() => {
    let cancelled = false;
    const client = anonClient();

    Promise.all([
      client.from("gc_bid_view").select("*").eq("share_slug", slug).order("sort_order", { ascending: true }),
      client.from("bid_lines").select("unit_cost_cents"),
    ])
      .then(([viewResult, costResult]) => {
        if (cancelled) return;
        const cost = pack(costResult);
        const refused = cost.code === "42501";
        setState({
          view: pack(viewResult),
          cost,
          message: refused
            ? "Signed-out read of unit_cost_cents was refused: 42501 permission denied."
            : `Signed-out read of unit_cost_cents returned ${cost.code ?? cost.status}.`,
        });
      })
      .catch(() => {
        if (cancelled) return;
        setState({
          view: null,
          cost: null,
          message: "The signed-out database response could not be read.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <section aria-labelledby="proof-heading" className={studioCard}>
      <details open className="group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <h2 id="proof-heading" className="text-sm font-semibold">
            Database Security X-Ray (42501)
          </h2>
          <span className="text-[13px] font-medium text-muted-foreground group-open:hidden">Show</span>
          <span className="hidden text-[13px] font-medium text-muted-foreground group-open:inline">Hide</span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-border px-4 py-3">
          <p id="proof-status" role="status" aria-live="polite" aria-atomic="true" className="text-sm">
            {state.message}
          </p>
          <div className="flex flex-col gap-4">
            <ProofCard title="gc_bid_view" payload={state.view} />
            <ProofCard
              title="unit_cost_cents"
              payload={state.cost}
              emphasizeCode={state.cost?.code === "42501" ? "42501" : null}
            />
          </div>
        </div>
      </details>
    </section>
  );
}

function ProofCard({
  title,
  payload,
  emphasizeCode,
}: {
  title: string;
  payload: Packed | null;
  emphasizeCode?: string | null;
}) {
  const headingId = `proof-${title}`;
  return (
    <article aria-labelledby={headingId} className="min-h-40 rounded-md border border-border bg-background p-3">
      <h3 id={headingId} className="font-semibold">
        {title}
      </h3>
      {emphasizeCode ? (
        <p className="mt-2 font-semibold tabular-nums text-destructive">{emphasizeCode} permission denied</p>
      ) : null}
      <pre
        tabIndex={0}
        aria-label={`${title} response`}
        className="mt-3 max-h-80 max-w-full overflow-auto rounded-md bg-muted p-3 font-mono text-xs leading-5 break-words whitespace-pre-wrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {payload ? JSON.stringify({ status: payload.status, body: payload.body }, null, 2) : "Waiting for the database…"}
      </pre>
    </article>
  );
}
