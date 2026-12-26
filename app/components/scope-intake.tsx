"use client";

import { useState } from "react";
import { AddScopeLine } from "@/app/components/add-scope-line";
import { PasteMessage } from "@/app/components/paste-message";
export function ScopeIntake({ bidId }: { bidId: string }) {
  const [mode, setMode] = useState<"line" | "paste">("line");

  return (
    <div>
      <p className="text-sm text-muted-foreground">
        Add a line by hand, or edit a line in the pricing list. The paste box only understands the sample revision note.
      </p>
      <div role="tablist" aria-label="How to update the scope" className="mt-3 inline-flex flex-wrap rounded-lg border border-border bg-muted p-1">
        <Tab selected={mode === "line"} onClick={() => setMode("line")}>
          Quick Add Line
        </Tab>
        <Tab selected={mode === "paste"} onClick={() => setMode("paste")}>
          Sample revision note
        </Tab>
      </div>
      <div className="mt-3">
        {mode === "line" ? <AddScopeLine bidId={bidId} embedded /> : <PasteMessage bidId={bidId} embedded />}
      </div>
    </div>
  );
}

function Tab({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`inline-flex min-h-11 cursor-pointer items-center rounded-md px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
    >
      {children}
    </button>
  );
}
