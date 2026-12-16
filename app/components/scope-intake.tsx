"use client";

import { useState } from "react";
import { AddScopeLine } from "@/app/components/add-scope-line";
import { PasteMessage } from "@/app/components/paste-message";
export function ScopeIntake({ bidId }: { bidId: string }) {
  const [mode, setMode] = useState<"line" | "paste">("line");

  return (
    <div>
      <p className="text-sm text-slate-600">
        Add a line by hand, or edit a line in the pricing list. The paste box only understands the Oak Street sample note.
      </p>
      <div role="tablist" aria-label="How to update the scope" className="mt-3 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
        <Tab selected={mode === "line"} onClick={() => setMode("line")}>
          Quick Add Line
        </Tab>
        <Tab selected={mode === "paste"} onClick={() => setMode("paste")}>
          Oak Street sample note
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
      className={`inline-flex h-9 items-center rounded-md px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${selected ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"}`}
    >
      {children}
    </button>
  );
}
