"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { inputClass } from "@/app/components/design";
import { jobMatchesStatus, type JobRow } from "@/app/dashboard/load-jobs";
import { RecordList } from "@/app/dashboard/record-list";

const FILTERS = [
  { id: "all", label: "All statuses" },
  { id: "draft", label: "Draft" },
  { id: "priced", label: "Priced" },
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
] as const;

export function JobBrowser({ jobs }: { jobs: JobRow[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<(typeof FILTERS)[number]["id"]>("all");
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return jobs.filter((job) => {
      const haystack = `${job.project_name} ${job.client_name}`.toLowerCase();
      return (!needle || haystack.includes(needle)) && jobMatchesStatus(job, status);
    });
  }, [jobs, query, status]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Search
          <span className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Project or client"
              className={inputClass("pl-10 font-normal")}
            />
          </span>
        </label>
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">Status</legend>
          <div className="mt-1 flex flex-wrap gap-2">
            {FILTERS.map((filter) => {
              const selected = status === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setStatus(filter.id)}
                  className={`inline-flex min-h-11 cursor-pointer items-center rounded-full px-3.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                    selected ? "bg-brand text-white" : "border border-border bg-card text-foreground hover:border-brand/30 hover:bg-muted"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {visible.length === 1 ? "1 job matches" : `${visible.length} jobs match`}
      </p>
      <RecordList
        records={visible}
        emptyTitle="No projects match that search"
        emptyBody="Try another project name, client, or status. The full job list stays on this account."
      />
    </div>
  );
}
