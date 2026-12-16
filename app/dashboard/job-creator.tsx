"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { field, press, studioCard } from "@/app/components/ui";
import { createJob, createRevision } from "@/app/actions/jobs";

const SAMPLES = [
  { label: "Oak Street walls", project: "Oak Street", client: "Northline Builders", description: "Living room walls", quantity: "420", unit: "sqft" },
  { label: "Hall walls", project: "Oak Street", client: "Northline Builders", description: "Hall walls, same finish as living room", quantity: "160", unit: "sqft" },
] as const;

export function JobCreator({ tips }: { tips: Array<{ id: string; label: string }> }) {
  const [jobState, jobAction] = useActionState(createJob, null);
  const [revisionState, revisionAction] = useActionState(createRevision, null);
  const [project, setProject] = useState("");
  const [client, setClient] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState("sqft");

  return (
    <section className={`${studioCard} flex flex-col gap-4 p-4`}>
      <div>
        <h2 className="text-sm font-semibold">New job & revision builder</h2>
        <p className="text-[13px] text-muted-foreground">Start a job from a sample line, or copy the latest revision.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {SAMPLES.map((sample) => (
          <button
            key={sample.label}
            type="button"
            className={`${press} inline-flex min-h-11 items-center rounded-full border border-border bg-background px-3 text-[13px] font-medium`}
            onClick={() => {
              setProject(sample.project);
              setClient(sample.client);
              setDescription(sample.description);
              setQuantity(sample.quantity);
              setUnit(sample.unit);
            }}
          >
            {sample.label}
          </button>
        ))}
      </div>
      <form action={jobAction} className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold">New job</h3>
        <Field id="project" label="Project" name="project" value={project} onChange={setProject} />
        <Field id="client" label="Client" name="client" value={client} onChange={setClient} />
        <Field id="description" label="First scope line" name="description" value={description} onChange={setDescription} />
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor="quantity">
            Quantity
            <input
              id="quantity"
              name="quantity"
              type="number"
              min="0.01"
              step="any"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              required
              className={`${field} font-normal tabular-nums`}
            />
          </label>
          <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor="unit">
            Unit
            <select id="unit" name="unit" value={unit} onChange={(event) => setUnit(event.target.value)} className={`${field} font-normal`}>
              <option value="sqft">sqft</option>
              <option value="lnft">lnft</option>
              <option value="each">each</option>
            </select>
          </label>
        </div>
        <Submit idle="Create job" busy="Creating job…" />
        <Status message={jobState?.message} tone={jobState?.tone} />
      </form>
      <form action={revisionAction} className="flex flex-col gap-2 border-t border-border pt-3">
        <h3 className="text-[13px] font-semibold">New revision</h3>
        {tips.length === 0 ? (
          <p className="text-[13px] text-muted-foreground">Create a job first. The next revision copies its latest scope.</p>
        ) : (
          <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor="bidId">
            Latest revision
            <select id="bidId" name="bidId" className={`${field} font-normal`}>
              {tips.map((tip) => (
                <option key={tip.id} value={tip.id}>
                  {tip.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <Submit idle="Create revision" busy="Creating revision…" disabled={tips.length === 0} />
        <Status message={revisionState?.message} tone={revisionState?.tone} />
      </form>
    </section>
  );
}

function Field({
  id,
  label,
  name,
  value,
  onChange,
}: {
  id: string;
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor={id}>
      {label}
      <input id={id} name={name} value={value} onChange={(event) => onChange(event.target.value)} required className={`${field} font-normal`} />
    </label>
  );
}

function Submit({ idle, busy, disabled = false }: { idle: string; busy: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || disabled} className={`${press} inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-on-primary`}>
      {pending ? busy : idle}
    </button>
  );
}

function Status({ message, tone }: { message?: string; tone?: "status" | "error" }) {
  return <p className={`min-h-5 text-[13px] ${tone === "error" ? "font-medium text-destructive" : ""}`}>{message ?? ""}</p>;
}
