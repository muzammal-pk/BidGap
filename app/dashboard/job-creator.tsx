"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Alert, buttonClass, cardClass, inputClass } from "@/app/components/design";
import { createJob, createRevision } from "@/app/actions/jobs";

const SAMPLES = [
  { label: "Living room walls", description: "Living room walls", quantity: "420", unit: "sqft" },
  { label: "Hall walls", description: "Hall walls, same finish as living room", quantity: "160", unit: "sqft" },
] as const;

type RateSetup = "saved" | "sample" | "blank" | "manual";
type Draft = { description: string; quantity: string; unit: string; cost: string; sell: string };

const CHOICES: Array<{ id: RateSetup; title: string; detail: string }> = [
  { id: "sample", title: "Sample painting rates", detail: "Wall, trim, ceiling, and door. Each rate has a private cost and a client price. A matching line is priced. Anything else stays open." },
  { id: "blank", title: "Blank rate card", detail: "Creates an empty card and the estimate. Every line stays unpriced until you enter a private cost and a client price." },
  { id: "manual", title: "Type prices on these lines", detail: "Enter both a private cost and a client price where you already know them. One side alone is not saved." },
];

const STEPS = [
  { id: 1, label: "Details" },
  { id: 2, label: "Scope" },
  { id: 3, label: "Review" },
] as const;

export function JobCreator({ hasRateCard }: { hasRateCard: boolean }) {
  const [jobState, jobAction] = useActionState(createJob, null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [project, setProject] = useState("");
  const [client, setClient] = useState("");
  const [rateSetup, setRateSetup] = useState<RateSetup>(hasRateCard ? "saved" : "sample");
  const [lines, setLines] = useState<Draft[]>([{ description: "", quantity: "100", unit: "sqft", cost: "", sell: "" }]);
  const [detailsError, setDetailsError] = useState("");
  const [scopeError, setScopeError] = useState("");

  function updateLine(index: number, patch: Partial<Draft>) {
    setLines((current) => current.map((line, item) => (item === index ? { ...line, ...patch } : line)));
  }

  function continueToScope() {
    if (project.trim().length < 2 || client.trim().length < 2) {
      setDetailsError("Enter a project name and a client name.");
      return;
    }
    setDetailsError("");
    setStep(2);
  }

  function continueToReview() {
    const incomplete = lines.some((line) => line.description.trim().length < 2 || !(Number(line.quantity) > 0));
    if (lines.length === 0 || incomplete) {
      setScopeError("Every line needs a description and a quantity greater than zero.");
      return;
    }
    setScopeError("");
    setStep(3);
  }

  return (
    <section className={cardClass("flex flex-col gap-6 p-5 sm:p-6")}>
      <ol className="grid grid-cols-3 gap-2">
        {STEPS.map((item) => {
          const current = step === item.id;
          const done = step > item.id;
          return (
            <li key={item.id} className={`rounded-xl px-3 py-3 ${current ? "bg-brand text-white" : done ? "bg-success-bg text-success" : "bg-muted text-muted-foreground"}`}>
              <p className="text-[11px] font-semibold tracking-[0.14em] uppercase">Step {item.id}</p>
              <p className="mt-1 text-sm font-semibold">{item.label}</p>
            </li>
          );
        })}
      </ol>
      {step === 1 ? (
        <div className="flex flex-col gap-4">
          <Field id="project" label="Project" value={project} onChange={setProject} />
          <Field id="client" label="Client" value={client} onChange={setClient} />
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">How should prices start?</legend>
            <p className="text-sm leading-6 text-muted-foreground">Private cost stays on your account. The client rate is the price a quotation can show.</p>
            {hasRateCard ? (
              <RateChoice
                checked={rateSetup === "saved"}
                title="Use the rate card already on my account"
                detail="Matching lines get that card's price. Lines with no match stay open."
                onSelect={() => setRateSetup("saved")}
              />
            ) : (
              <p className="text-sm text-muted-foreground">You do not have a rate card yet. Pick one of these. You can still create the estimate.</p>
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
          {detailsError ? <Alert tone="error" title={detailsError} /> : null}
          <button type="button" className={`${buttonClass()} w-fit`} onClick={continueToScope}>
            Continue to scope
          </button>
        </div>
      ) : null}
      {step === 2 ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {SAMPLES.map((sample) => (
              <button
                key={sample.label}
                type="button"
                className={buttonClass("secondary")}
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
            <div key={index} className="grid gap-3 rounded-2xl border border-border bg-canvas/60 p-4">
              <label className="flex flex-col gap-1 text-sm font-semibold" htmlFor={`line-${index}`}>
                Scope line {index + 1}
                <input id={`line-${index}`} value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })} className={inputClass("font-normal")} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-sm font-semibold" htmlFor={`qty-${index}`}>
                  Quantity
                  <input id={`qty-${index}`} type="number" min="0.01" step="any" value={line.quantity} onChange={(event) => updateLine(index, { quantity: event.target.value })} className={inputClass("font-normal tabular-nums")} />
                </label>
                <label className="flex flex-col gap-1 text-sm font-semibold" htmlFor={`unit-${index}`}>
                  Unit
                  <select id={`unit-${index}`} value={line.unit} onChange={(event) => updateLine(index, { unit: event.target.value })} className={inputClass("font-normal")}>
                    <option value="sqft">sqft</option>
                    <option value="lnft">lnft</option>
                    <option value="each">each</option>
                  </select>
                </label>
              </div>
              {rateSetup === "manual" ? (
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-sm font-semibold" htmlFor={`cost-${index}`}>
                    Private cost, optional
                    <input id={`cost-${index}`} inputMode="decimal" value={line.cost} onChange={(event) => updateLine(index, { cost: event.target.value })} placeholder="0.85" className={inputClass("font-normal tabular-nums")} />
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-semibold" htmlFor={`sell-${index}`}>
                    Client rate, optional
                    <input id={`sell-${index}`} inputMode="decimal" value={line.sell} onChange={(event) => updateLine(index, { sell: event.target.value })} placeholder="1.70" className={inputClass("font-normal tabular-nums")} />
                  </label>
                </div>
              ) : null}
            </div>
          ))}
          {scopeError ? <Alert tone="error" title={scopeError} /> : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass("secondary")} onClick={() => setLines((current) => [...current, { description: "", quantity: "100", unit: "sqft", cost: "", sell: "" }])}>
              Add another line
            </button>
            <button type="button" className={buttonClass("secondary")} onClick={() => setStep(1)}>
              Back
            </button>
            <button type="button" className={buttonClass()} onClick={continueToReview}>
              Review estimate
            </button>
          </div>
        </div>
      ) : null}
      {step === 3 ? (
        <form action={jobAction} className="flex flex-col gap-4">
          <input type="hidden" name="project" value={project} />
          <input type="hidden" name="client" value={client} />
          <input type="hidden" name="rateSetup" value={rateSetup} />
          <input type="hidden" name="lines" value={JSON.stringify(lines)} />
          <div className="rounded-2xl bg-canvas px-4 py-4">
            <p className="text-base font-semibold">{project || "Untitled project"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{client || "No client yet"} · original estimate · {choiceLabel(rateSetup)}</p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-border">
            <div className="hidden grid-cols-[minmax(0,1fr)_6rem_5rem_8rem] gap-3 border-b border-border bg-muted/50 px-4 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase sm:grid">
              <span>Scope</span>
              <span>Qty</span>
              <span>Unit</span>
              <span>Pricing</span>
            </div>
            <ul>
              {lines.map((line, index) => (
                <li key={index} className="grid grid-cols-1 gap-1 border-b border-border px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,1fr)_6rem_5rem_8rem] sm:items-center">
                  <p className="text-sm font-medium">{line.description || "Empty line"}</p>
                  <p className="text-sm tabular-nums text-muted-foreground">{line.quantity}</p>
                  <p className="text-sm text-muted-foreground">{line.unit}</p>
                  <p className="text-sm text-muted-foreground">
                    {rateSetup === "manual" && line.cost && line.sell ? `Cost ${line.cost} / sell ${line.sell}` : null}
                    {rateSetup === "manual" && !line.cost && !line.sell ? "Unpriced" : null}
                    {rateSetup === "blank" ? "Unpriced until you enter a price" : null}
                    {rateSetup === "saved" || rateSetup === "sample" ? "Matched after save" : null}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm leading-6 text-muted-foreground">
            A line stays unpriced until a rate matches it or you enter both prices. Nothing is guessed. No second revision is created.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass("secondary")} onClick={() => setStep(2)}>
              Back
            </button>
            <Submit idle="Create original estimate" busy="Creating estimate…" />
          </div>
          <Status message={jobState?.message} tone={jobState?.tone} />
        </form>
      ) : null}
    </section>
  );
}

export function RevisionPanel({ tips }: { tips: Array<{ id: string; label: string }> }) {
  const [revisionState, revisionAction] = useActionState(createRevision, null);
  return (
    <form action={revisionAction} className={cardClass("flex flex-col gap-4 p-5 sm:p-6")}>
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Later revision</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">Copies the latest scope and its quoted prices. It does not start a blank project.</p>
      </div>
      {tips.length === 0 ? (
        <p className="text-sm text-muted-foreground">Create an estimate first. The next revision copies its latest scope.</p>
      ) : (
        <label className="flex flex-col gap-1 text-sm font-semibold" htmlFor="bidId">
          Latest revision
          <select id="bidId" name="bidId" className={inputClass("font-normal")}>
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
  );
}

function RateChoice({ checked, title, detail, onSelect }: { checked: boolean; title: string; detail: string; onSelect: () => void }) {
  return (
    <label className={`flex cursor-pointer gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors duration-200 ${checked ? "border-brand bg-brand/5" : "border-border hover:border-brand/30"}`}>
      <input type="radio" name="rate-choice" checked={checked} onChange={onSelect} className="mt-1" />
      <span>
        <span className="font-semibold">{title}</span>
        <span className="mt-0.5 block leading-6 text-muted-foreground">{detail}</span>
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
    <label className="flex flex-col gap-1 text-sm font-semibold" htmlFor={id}>
      {label}
      <input id={id} value={value} onChange={(event) => onChange(event.target.value)} className={inputClass("font-normal")} />
    </label>
  );
}

function Submit({ idle, busy, disabled = false }: { idle: string; busy: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || disabled} className={`${buttonClass()} w-fit`}>
      {pending ? busy : idle}
    </button>
  );
}

function Status({ message, tone }: { message?: string; tone?: "status" | "error" }) {
  if (!message) return <p className="min-h-5" aria-live="polite" />;
  return <Alert tone={tone === "error" ? "error" : "success"} title={message} />;
}
