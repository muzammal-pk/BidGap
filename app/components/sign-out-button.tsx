"use client";

import { useState } from "react";
import { finishSignOut } from "@/app/actions/session";
import { buttonClass } from "@/app/components/design";
import { browserBackend } from "@/app/lib/browser-backend";

export function SignOutButton({
  tone = "header",
}: {
  tone?: "header" | "sidebar" | "inline";
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setPending(true);
    setError("");
    try {
      const result = await browserBackend().auth.signOut();
      if (result.error) {
        setError("Sign out did not finish. Try again.");
        setPending(false);
        return;
      }
    } catch {
      setError("Sign out did not finish. Try again.");
      setPending(false);
      return;
    }
    await finishSignOut();
  }

  const className =
    tone === "sidebar"
      ? "mt-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg px-3 text-sm font-semibold text-navy-muted hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
      : tone === "inline"
        ? `${buttonClass("secondary")} w-fit whitespace-nowrap`
        : `${buttonClass("secondary")} shrink-0 whitespace-nowrap px-3 sm:px-4`;

  return (
    <div className={tone === "sidebar" ? "w-full" : "flex flex-col items-end gap-1"}>
      <button type="button" className={className} onClick={() => void signOut()} disabled={pending}>
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {error ? (
        <p role="alert" className={`text-xs ${tone === "sidebar" ? "px-1 text-red-200" : "text-danger-fg"}`}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
