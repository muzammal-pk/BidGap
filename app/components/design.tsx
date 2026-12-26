import type { ReactNode } from "react";

const buttonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors duration-200 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

const buttonVariants = {
  primary: "bg-brand text-white shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_8px_18px_-12px_rgba(15,118,110,0.7)] hover:bg-brand-strong",
  secondary: "border border-border bg-card text-foreground hover:border-brand/30 hover:bg-muted",
  ghost: "text-brand hover:bg-muted",
  danger: "border border-danger-fg/25 bg-card text-danger-fg hover:bg-danger-bg",
  destructive: "bg-destructive text-on-destructive hover:opacity-90",
} as const;

const homeButtonBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors duration-200 touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60";

const homeButtonVariants = {
  primary:
    "bg-brand text-white shadow-[0_10px_20px_-14px_rgba(15,118,110,0.9)] hover:bg-brand-strong",
  secondary: "border border-brand/30 bg-card text-brand hover:bg-brand-wash",
} as const;

export function buttonClass(variant: keyof typeof buttonVariants = "primary", block = false) {
  return `${buttonBase} ${buttonVariants[variant]} ${block ? "w-full" : ""}`;
}

export function homeButtonClass(variant: keyof typeof homeButtonVariants = "primary", block = false) {
  return `${homeButtonBase} ${homeButtonVariants[variant]} ${block ? "w-full" : ""}`;
}

export function cardClass(className = "") {
  return `rounded-2xl border border-border/90 bg-card text-card-foreground shadow-[0_1px_1px_rgba(4,47,46,0.04),0_16px_32px_-24px_rgba(4,47,46,0.28)] ${className}`;
}

export function inputClass(className = "") {
  return `min-h-11 w-full rounded-lg border border-border bg-card px-3 text-base text-foreground shadow-[inset_0_1px_2px_rgba(4,47,46,0.04)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${className}`;
}

const badgeTones = {
  draft: "bg-muted text-foreground",
  pending: "bg-warning-bg text-warning-fg",
  priced: "bg-brand/10 text-brand",
  approved: "bg-success-bg text-success",
} as const;

export function Badge({ tone, children }: { tone: keyof typeof badgeTones; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${badgeTones[tone]}`}>
      {children}
    </span>
  );
}

const alertTones = {
  error: "border-danger-fg/20 bg-danger-bg text-danger-fg",
  success: "border-success/20 bg-success-bg text-success",
  info: "border-border bg-card text-foreground",
} as const;

export function Alert({
  tone,
  title,
  children,
}: {
  tone: keyof typeof alertTones;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 ${alertTones[tone]}`}>
      <p className="text-sm font-semibold">{title}</p>
      {children ? <div className="mt-1 text-sm">{children}</div> : null}
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className={`${cardClass("px-5 py-8 text-center")}`}>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{children}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}
