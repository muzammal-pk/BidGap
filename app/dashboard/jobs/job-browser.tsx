"use client";

import { useMemo, useState } from "react";
import { cardClass, inputClass } from "@/app/components/design";
import { jobMatchesStatus, type JobRow } from "@/app/dashboard/load-jobs";
import { ProjectRow } from "@/app/dashboard/project-row";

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
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          Search
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Project or client"
            className={inputClass("font-normal")}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium sm:w-48">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value as (typeof FILTERS)[number]["id"])} className={inputClass("font-normal")}>
            {FILTERS.map((filter) => (
              <option key={filter.id} value={filter.id}>
                {filter.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      {visible.length === 0 ? (
        <p className="rounded-xl border border-border bg-card px-5 py-8 text-sm leading-6 text-muted-foreground">No projects match that search.</p>
      ) : (
        <ul className={cardClass("overflow-hidden")}>
          {visible.map((job) => (
            <ProjectRow key={job.id} bid={job} />
          ))}
        </ul>
      )}
    </div>
  );
}
