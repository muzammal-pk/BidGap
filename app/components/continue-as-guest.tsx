"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass } from "@/app/components/design";
import { browserBackend } from "@/app/lib/browser-backend";
import { createGuestCredentials } from "@/app/lib/guest-account";

export function ContinueAsGuest({
  variant = "secondary",
  className,
}: {
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function startGuest() {
    setPending(true);
    setError("");
    try {
      const credentials = createGuestCredentials();
      const result = await browserBackend().auth.signUp.email({
        email: credentials.email,
        password: credentials.password,
        name: "Guest",
      });
      if (result.error || !result.data?.session) {
        setError("The guest account was not created. Try again.");
        setPending(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("The guest account was not created. Try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        className={className ?? buttonClass(variant)}
        disabled={pending}
        onClick={() => void startGuest()}
      >
        {pending ? "Creating guest account…" : "Continue as guest"}
      </button>
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}
