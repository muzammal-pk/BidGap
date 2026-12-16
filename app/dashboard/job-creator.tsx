"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { field, press, studioCard } from "@/app/components/ui";
import { createJob, createRevision } from "@/app/actions/jobs";

const SAMPLES = [
  { label: "Living room walls", description: "Living room walls", quantity: "420", unit: "sqft" },
  { label: "Hall walls", description: "Hall walls, same finish as living room", quantity: "160", unit: "sqft" },
] as const;

type RateSetup = "saved" | "sample" | "blank" | "manual";
type Draft = { description: string; quantity: string; unit: string; cost: string; sell: string };

const CHOICES: Array<{ id: RateSetup; title: string; detail: string }> = [
  { id: "sample", title: "Sample painting rates", detail: "Wall, trim, ceiling, and door. A matching line gets a price. Anything else stays open." },
  { id: "blank", title: "Blank rate card", detail: "Create the estimate now. Every line stays unpriced until you enter a price." },
  { id: "manual", title: "Type prices on these lines", detail: "Enter a cost and a client price only where you already know them." },
];

export function JobCreator({
  tips,
  hasRateCard,
}: {
  tips: Array<{ id: string; label: string }>;
  hasRateCard: boolean;
}) {
  const [jobState, jobAction] = useActionState(createJob, null);
  const [revisionState, revisionAction] = useActionState(createRevision, null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [project, setProject] = useState("");
  const [client, setClient] = useState("");
  const [rateSetup, setRateSetup] = useState<RateSetup>(hasRateCard ? "saved" : "sample");
  const [lines, setLines] = useState<Draft[]>([{ description: "", quantity: "100", unit: "sqft", cost: "", sell: "" }]);

  function updateLine(index: number, patch: Partial<Draft>) {
    setLines((current) => current.map((line, item) => (item === index ? { ...line, ...patch } : line)));
  }

  return (
    <section className={`${studioCard} flex flex-col gap-4 p-4`}>
      <div>
        <h2 className="text-sm font-semibold">New job</h2>
        <p className="text-[13px] text-muted-foreground">Project details, then scope, then a review. This creates the original estimate only.</p>
      </div>
      <ol className="flex gap-3 text-[12px] font-semibold text-slate-500">
        <li className={step === 1 ? "text-blue-700" : ""}>1. Details</li>
        <li className={step === 2 ? "text-blue-700" : ""}>2. Scope</li>
        <li className={step === 3 ? "text-blue-700" : ""}>3. Review</li>
      </ol>
      {step === 1 ? (
        <div className="flex flex-col gap-3">
          <Field id="project" label="Project" value={project} onChange={setProject} />
          <Field id="client" label="Client" value={client} onChange={setClient} />
          <fieldset className="flex flex-col gap-2">
            <legend className="text-[13px] font-semibold">How should prices start?</legend>
            {hasRateCard ? (
              <RateChoice
                checked={rateSetup === "saved"}
                title="Use the rate card already on my account"
                detail="Matching lines get that card's price. Lines with no match stay open."
                onSelect={() => setRateSetup("saved")}
              />
            ) : (
              <p className="text-[13px] text-muted-foreground">You do not have a rate card yet. Pick one of these. You can still create the estimate.</p>
            )}
            {CHOICES.map((choice) => (
              <RateChoice
                key={choice.id}
                checked={rateSetup === choice.id}
                title={choice.title}
                detail={choice.detail}
                onSelect={() => setRateSetup(choice.id)}
              />
            ))}
          </fieldset>
          <button type="button" className={`${press} inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-on-primary`} onClick={() => setStep(2)}>
            Continue to scope
          </button>
        </div>
      ) : null}
      {step === 2 ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                className={`${press} inline-flex min-h-11 items-center rounded-full border border-border bg-background px-3 text-[13px] font-medium`}
                onClick={() =>
                  setLines((current) => [
                    ...current.filter((line) => line.description.trim()),
                    { description: sample.description, quantity: sample.quantity, unit: sample.unit, cost: "", sell: "" },
                  ])
                }
              >
                {sample.label}
              </button>
            ))}
          </div>
          {lines.map((line, index) => (
            <div key={index} className="grid gap-2 rounded-md border border-border p-3">
              <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor={`line-${index}`}>
                Scope line {index + 1}
                <input id={`line-${index}`} value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })} className={`${field} font-normal`} />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor={`qty-${index}`}>
                  Quantity
                  <input id={`qty-${index}`} type="number" min="0.01" step="any" value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} className={`${field} font-normal tabular-nums`} />
                </label>
                <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor={`unit-${index}`}>
                  Unit
                  <select id={`unit-${index}`} value={line.unit} onChange={(event) => updateLine(index, { unit: event.target.value })} className={`${field} font-normal`}>
                    <option value="sqft">sqft</option>
                    <option value="lnft">lnft</option>
                    <option value="each">each</option>
                  </select>
                </label>
              </div>
              {rateSetup === "manual" ? (
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor={`cost-${index}`}>
                    Your cost, optional
                    <input id={`cost-${index}`} inputMode="decimal" value={line.cost} onChange={(event) => updateLine(index, { cost: event.target.value })} placeholder="0.85" className={`${field} font-normal tabular-nums`} />
                  </label>
                  <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor={`sell-${index}`}>
                    Client price, optional
                    <input id={`sell-${index}`} inputMode="decimal" value={line.sell} onChange={(event) => updateLine(index, { sell: event.target.value })} placeholder="1.70" className={`${field} font-normal tabular-nums`} />
                  </label>
                </div>
              ) : null}
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${press} inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm font-semibold`} onClick={() => setLines((current) => [...current, { description: "", quantity: "100", unit: "sqft", cost: "", sell: "" }])}>
              Add another line
            </button>
            <button type="button" className={`${press} inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm font-semibold`} onClick={() => setStep(1)}>
              Back
            </button>
            <button type="button" className={`${press} inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-on-primary`} onClick={() => setStep(3)}>
              Review estimate
            </button>
          </div>
        </div>
      ) : null}
      {step === 3 ? (
        <form action={jobAction} className="flex flex-col gap-3">
          <input type="hidden" name="project" value={project} />
          <input type="hidden" name="client" value={client} />
          <input type="hidden" name="rateSetup" value={rateSetup} />
          <input type="hidden" name="lines" value={JSON.stringify(lines)} />
          <div>
            <p className="text-sm font-semibold">{project || "Untitled project"}</p>
            <p className="text-[13px] text-muted-foreground">{client || "No client yet"} · original estimate · {choiceLabel(rateSetup)}</p>
          </div>
          <ul className="flex flex-col gap-1 text-[13px]">
            {lines.map((line, index) => (
              <li key={index}>
                {line.description || "Empty line"} · {line.quantity} {line.unit}
                {rateSetup === "manual" && line.cost && line.sell ? ` · cost ${line.cost} / sell ${line.sell}` : ""}
                {rateSetup === "manual" && !line.cost && !line.sell ? " · unpriced" : ""}
                {rateSetup === "blank" ? " · unpriced until you enter a price" : ""}
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-muted-foreground">
            A line stays unpriced until a rate matches it or you enter both prices. Nothing is guessed. No second revision is created.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${press} inline-flex min-h-11 items-center rounded-md border border-border px-3 text-sm font-semibold`} onClick={() => setStep(2)}>
              Back
            </button>
            <Submit idle="Create original estimate" busy="Creating estimate…" />
          </div>
          <Status message={jobState?.message} tone={jobState?.tone} />
        </form>
      ) : null}
      <form action={revisionAction} className="flex flex-col gap-2 border-t border-border pt-3">
        <h3 className="text-[13px] font-semibold">Later revision</h3>
        <p className="text-[13px] text-muted-foreground">Copies the latest scope and its quoted prices. It does not invent a blank duplicate.</p>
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

function RateChoice({ checked, title, detail, onSelect }: { checked: boolean; title: string; detail: string; onSelect: () => void }) {
  return (
    <label className="flex cursor-pointer gap-2 rounded-md border border-border px-3 py-2 text-[13px]">
      <input type="radio" name="rate-choice" checked={checked} onChange={onSelect} className="mt-1" />
      <span>
        <span className="font-semibold">{title}</span>
        <span className="mt-0.5 block text-muted-foreground">{detail}</span>
      </span>
    </label>
  );
}

function choiceLabel(setup: RateSetup): string {
  if (setup === "saved") return "your saved rate card";
  if (setup === "sample") return "sample painting rates";
  if (setup === "blank") return "blank rate card";
  return "prices typed on the lines";
}

function Field({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1 text-[13px] font-semibold" htmlFor={id}>
      {label}
      <input id={id} value={value} onChange={(event) => onChange(event.target.value)} className={`${field} font-normal`} />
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
