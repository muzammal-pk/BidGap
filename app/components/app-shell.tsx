import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/app/components/logo-mark";
import { SignOutButton } from "@/app/components/sign-out-button";

export function AppShell({
  active,
  signedIn,
  actions,
  project,
  children,
}: {
  active: "workspace" | "jobs" | "sign-in";
  signedIn: boolean;
  actions?: ReactNode;
  project?: string;
  children: ReactNode;
}) {
  const jobsHref = signedIn ? "/dashboard" : "/sign-in?next=dashboard";

  return (
    <>
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-40 focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 h-16 border-b border-border bg-card px-4 sm:px-6">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 sm:gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <LogoMark />
              <span className="text-base font-bold text-foreground">BidGap</span>
            </Link>
            {project ? (
              <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-muted-foreground">
                {project}
              </span>
            ) : (
              <nav aria-label="Primary" className="flex items-center gap-4 text-sm font-medium">
                <Link
                  href="/"
                  aria-current={active === "workspace" ? "page" : undefined}
                  className={active === "workspace" ? "text-foreground" : "text-muted-foreground hover:text-foreground"}
                >
                  Workspace
                </Link>
                <Link
                  href={jobsHref}
                  aria-current={active === "jobs" ? "page" : undefined}
                  className={active === "jobs" ? "text-foreground" : "text-muted-foreground hover:text-foreground"}
                >
                  Jobs
                </Link>
              </nav>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            {signedIn ? <SignOutButton /> : null}
          </div>
        </div>
      </header>
      <div id="content">{children}</div>
    </>
  );
}
