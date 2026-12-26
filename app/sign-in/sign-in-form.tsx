"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { saveRateCard } from "@/app/actions/account";
import { buttonClass, inputClass } from "@/app/components/design";
import { browserBackend } from "@/app/lib/browser-backend";

export function SignInForm({
  next,
  initialError,
  initialMode = "in",
}: {
  next: string;
  initialError: string;
  initialMode?: "in" | "up";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">(initialMode);
  const [error, setError] = useState(initialError);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    document.title = mode === "up" ? "BidGap — Create account" : "BidGap — Sign in";
  }, [mode]);

  async function submit(formData: FormData) {
    setError("");
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter the email address for this account.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password of at least 8 characters.");
      return;
    }
    if (mode === "up" && (name.length < 2 || name.length > 80)) {
      setError("Enter your name, from 2 to 80 characters.");
      return;
    }

    setPending(true);
    try {
      const backend = browserBackend();
      const result =
        mode === "up"
          ? await backend.auth.signUp.email({ email, password, name })
          : await backend.auth.signIn.email({ email, password });
      if (result.error || !result.data?.session) {
        setError(plainAuthError(result.error?.message, mode));
        setPending(false);
        return;
      }
      if (next === "clone") {
        await saveRateCard();
        return;
      }
      router.push(next === "rates" ? "/dashboard/rates" : "/dashboard");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? plainAuthError(caught.message, mode) : "Sign-in failed. Try again.");
      setPending(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(new FormData(event.currentTarget));
      }}
    >
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Account action">
        <button
          type="button"
          aria-pressed={mode === "in"}
          className={`min-h-11 rounded-md text-sm font-semibold ${mode === "in" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          onClick={() => {
            setMode("in");
            setError("");
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          aria-pressed={mode === "up"}
          className={`min-h-11 rounded-md text-sm font-semibold ${mode === "up" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
          onClick={() => {
            setMode("up");
            setError("");
          }}
        >
          Create account
        </button>
      </div>
      {mode === "up" ? (
        <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="name">
          Name
          <input id="name" name="name" autoComplete="name" required minLength={2} maxLength={80} className={inputClass()} />
        </label>
      ) : null}
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="email">
        Email
        <input id="email" name="email" type="email" autoComplete="username" required className={inputClass()} />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium" htmlFor="password">
        Password
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "up" ? "new-password" : "current-password"}
          required
          minLength={8}
          className={inputClass()}
        />
        <span className="text-xs font-normal text-muted-foreground">At least 8 characters.</span>
      </label>
      <p role="alert" className="min-h-6 text-sm font-medium text-danger-fg">
        {error}
      </p>
      <button type="submit" disabled={pending} className={buttonClass()}>
        {pending ? (mode === "up" ? "Creating account…" : "Signing in…") : mode === "up" ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}

function plainAuthError(message: string | undefined, mode: "in" | "up"): string {
  const text = message?.trim() ?? "";
  if (text && text.length < 180 && !/sql|stack|token|password hash/i.test(text)) return text;
  return mode === "up"
    ? "The account was not created. Check the email and password, or sign in if you already have an account."
    : "That email or password did not match. Try again, or create an account.";
}
