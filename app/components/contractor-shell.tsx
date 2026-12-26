"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Briefcase, ClipboardList, LayoutDashboard, Menu, Paintbrush, ScanSearch, X } from "lucide-react";
import { LogoMark } from "@/app/components/logo-mark";
import { buttonClass } from "@/app/components/design";

export type ContractorNavItem = {
  id: "overview" | "jobs" | "estimates" | "intelligence" | "rates";
  href: string;
  label: string;
};

const icons = {
  overview: LayoutDashboard,
  jobs: Briefcase,
  estimates: ClipboardList,
  intelligence: ScanSearch,
  rates: Paintbrush,
} as const;

export const contractorNav: ContractorNavItem[] = [
  { id: "overview", href: "/dashboard", label: "Overview" },
  { id: "jobs", href: "/dashboard/jobs", label: "My Jobs" },
  { id: "estimates", href: "/dashboard/estimates", label: "Estimates" },
  { id: "intelligence", href: "/dashboard/intelligence", label: "Intelligence" },
  { id: "rates", href: "/dashboard/rates", label: "Rate Card" },
];

export function ContractorShell({
  signedIn,
  name,
  email,
  nav,
  dense = false,
  children,
}: {
  signedIn: boolean;
  name: string | null;
  email: string | null;
  nav: ContractorNavItem[];
  dense?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const primary = signedIn
    ? { href: "/dashboard/estimates/new", label: "Create New Job" }
    : { href: "/sign-in?next=dashboard", label: "Sign in" };
  const overview = pathname === "/dashboard";
  const creating = pathname === "/dashboard/estimates/new";

  return (
    <div className="min-h-dvh bg-canvas text-base text-foreground">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:text-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to content
      </a>
      <div className="md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="sticky top-0 z-30 hidden h-dvh flex-col bg-navy text-on-navy md:flex">
          <SidebarBody nav={nav} pathname={pathname} email={email} signedIn={signedIn} />
        </aside>
        <div className="min-w-0">
          <header className={`sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-sm sm:px-6 ${overview ? "md:hidden" : ""}`}>
            <button
              type="button"
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:hidden"
              aria-expanded={open}
              aria-controls="contractor-nav"
              onClick={() => setOpen(true)}
            >
              <Menu aria-hidden="true" className="size-5" />
              <span className="sr-only">Open menu</span>
            </button>
            <Link href={signedIn ? "/dashboard" : "/"} className="inline-flex items-center gap-2 rounded-md font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:hidden">
              <LogoMark className="size-7" />
              <span>BidGap</span>
            </Link>
            {overview ? null : (
              <p className="hidden min-w-0 truncate text-sm text-muted-foreground md:block">
                {signedIn ? accountLabel(name, email) : "Sign in to see your jobs"}
              </p>
            )}
            {overview || creating ? null : (
              <Link href={primary.href} className={`${buttonClass()} ml-auto`} onClick={() => setOpen(false)}>
                {primary.label}
              </Link>
            )}
          </header>
          <main id="content" className={`mx-auto w-full ${overview ? "max-w-[76rem] px-4 py-8 sm:px-8 lg:px-10 lg:py-12" : `max-w-7xl px-4 sm:px-6 lg:px-8 ${dense ? "py-4" : "py-6"}`}`}>
            {children}
          </main>
        </div>
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" className="absolute inset-0 cursor-pointer bg-navy/50" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div id="contractor-nav" role="dialog" aria-modal="true" aria-label="Navigation" className="relative flex h-full w-[min(100%,18rem)] flex-col bg-navy text-on-navy shadow-[0_12px_40px_rgba(15,39,68,0.28)]">
            <SidebarBody
              nav={nav}
              pathname={pathname}
              email={email}
              signedIn={signedIn}
              onNavigate={() => setOpen(false)}
              onClose={() => setOpen(false)}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SidebarBody({
  nav,
  pathname,
  email,
  signedIn,
  onNavigate,
  onClose,
}: {
  nav: ContractorNavItem[];
  pathname: string;
  email: string | null;
  signedIn: boolean;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  return (
    <>
      <div className="flex h-16 items-center justify-between gap-2 px-5">
        <Link
          href={signedIn ? "/dashboard" : "/"}
          className="inline-flex items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          onClick={onNavigate}
        >
          <LogoMark className="size-7" />
          <span className="text-base font-semibold">BidGap</span>
        </Link>
        {onClose ? (
          <button
            type="button"
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-on-navy hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            onClick={onClose}
          >
            <X aria-hidden="true" className="size-5" />
            <span className="sr-only">Close menu</span>
          </button>
        ) : null}
      </div>
      <nav aria-label="Primary" className="flex flex-1 flex-col gap-1.5 px-3 py-4">
        <p className="px-3 pb-2 text-xs font-medium tracking-wide text-navy-muted">Your work</p>
        {nav.map((item) => {
          const Icon = icons[item.id];
          const current = isCurrent(item, pathname);
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={current ? "page" : undefined}
              onClick={() => onNavigate?.()}
              className={`inline-flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                current ? "bg-white/15 font-semibold text-white" : "font-medium text-navy-muted hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-5 py-5">
        {email ? <p className="truncate text-xs text-navy-muted">{email}</p> : null}
        <Link
          href="/"
          onClick={onNavigate}
          className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-navy-muted underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Oak Street demo
        </Link>
      </div>
    </>
  );
}

function accountLabel(name: string | null, email: string | null) {
  const trimmed = name?.trim() ?? "";
  if (trimmed && !/^(admin|user|authenticated|account|test)$/i.test(trimmed)) return trimmed;
  return email ?? "Your account";
}

function isCurrent(item: ContractorNavItem, pathname: string) {
  if (item.id === "overview") return pathname === "/dashboard";
  if (item.id === "jobs") return pathname === "/dashboard/jobs" || pathname.startsWith("/b/");
  if (item.id === "estimates") return pathname === "/dashboard/estimates" || pathname.startsWith("/dashboard/estimates/");
  if (item.id === "intelligence") return pathname === "/dashboard/intelligence" || pathname.startsWith("/dashboard/intelligence/");
  if (item.id === "rates") return pathname === "/dashboard/rates" || pathname.startsWith("/dashboard/rates/");
  return pathname === item.href;
}
