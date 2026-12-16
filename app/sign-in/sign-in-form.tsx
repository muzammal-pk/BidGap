"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveRateCard } from "@/app/actions/account";
import { field, press } from "@/app/components/ui";
import { browserBackend } from "@/app/lib/browser-backend";

export function SignInForm({ next, initialError }: { next: string; initialError: string }) {
  const router = useRouter();
  const [error, setError] = useState(initialError);
  const [pending, setPending] = useState<"in" | "up" | null>(null);

  async function submit(intent: "in" | "up", formData: FormData) {
    setPending(intent);
    setError("");
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").trim();
    try {
      const backend = browserBackend();
      const result =
        intent === "up"
          ? await backend.auth.signUp.email({ email, password, name: name || email })
          : await backend.auth.signIn.email({ email, password });
      if (result.error || !result.data?.session) {
        setError(result.error?.message || "Sign-in did not start a session.");
        setPending(null);
        return;
      }
      if (next === "clone") {
        await saveRateCard();
        return;
      }
      router.push(next === "dashboard" ? "/dashboard" : "/");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-in failed.");
      setPending(null);
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const intent = submitter instanceof HTMLButtonElement && submitter.value === "up" ? "up" : "in";
        void submit(intent, new FormData(event.currentTarget));
      }}
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className="text-sm font-semibold">
          Name
        </label>
        <input
          id="name"
          name="name"
          autoComplete="name"
          className={field}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="text-sm font-semibold">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className={field}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-semibold">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          className={field}
        />
        <p className="text-sm text-muted-foreground">At least 8 characters. Paste is allowed.</p>
      </div>
      <p role="alert" className="min-h-6 text-sm font-medium text-destructive">
        {error}
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="intent"
          value="in"
          disabled={pending !== null}
          className={`${press} inline-flex min-h-11 items-center rounded-md bg-primary px-4 text-sm font-semibold text-on-primary`}
        >
          {pending === "in" ? "Signing in…" : "Sign in"}
        </button>
        <button
          type="submit"
          name="intent"
          value="up"
          disabled={pending !== null}
          className={`${press} inline-flex min-h-11 items-center rounded-md bg-accent px-4 text-sm font-semibold text-on-accent`}
        >
          {pending === "up" ? "Creating account…" : "Create account"}
        </button>
      </div>
    </form>
  );
}
