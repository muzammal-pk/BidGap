"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Briefcase, ClipboardList, LayoutDashboard, Menu, Paintbrush, Plus, ScanSearch, X } from "lucide-react";
import { LogoMark } from "@/app/components/logo-mark";
import { SignOutButton } from "@/app/components/sign-out-button";
import { buttonClass } from "@/app/components/design";
import { visibleAccountEmail } from "@/app/lib/guest-account";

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
  { id: "intelligence", href: "/dashboard/intelligence", label: "Scope review" },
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
  const creating = pathname === "/dashboard/estimates/new";
  const section = sectionLabel(pathname);

  return (
    <div className="min-h-dvh bg-canvas text-base text-foreground">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:text-foreground focus:outline-2 focus:outline-offset-2 focus:outline-ring"
      >
        Skip to content
      </a>
      <div className="md:grid md:grid-cols-[16.25rem_minmax(0,1fr)]">
        <aside className="sticky top-0 z-30 hidden h-dvh flex-col border-r border-white/5 bg-navy text-on-navy md:flex">
          <SidebarBody nav={nav} pathname={pathname} name={name} email={email} signedIn={signedIn} />
        </aside>
        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/80 bg-card/90 px-4 backdrop-blur-md sm:px-6">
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
            <Link href={signedIn ? "/dashboard" : "/"} className="inline-flex min-w-0 items-center gap-2 rounded-md font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:hidden">
              <LogoMark className="size-7 shrink-0" />
              <span className="hidden min-[420px]:inline">BidGap</span>
            </Link>
            <div className="hidden min-w-0 md:block">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Workspace</p>
              <p className="truncate text-sm font-semibold text-foreground">{section}</p>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <p className="hidden max-w-[16rem] truncate text-sm text-muted-foreground lg:block">
                {signedIn ? accountLabel(name, visibleAccountEmail(email)) : "Sign in to see your jobs"}
              </p>
              {signedIn ? <SignOutButton /> : null}
              {creating ? null : (
                <Link href={primary.href} className={`${buttonClass()} shrink-0 whitespace-nowrap px-3 sm:px-4`} onClick={() => setOpen(false)}>
                  {signedIn ? <Plus aria-hidden="true" className="hidden size-4 sm:block" /> : null}
                  {primary.label}
                </Link>
              )}
            </div>
          </header>
          <main id="content" className={`mx-auto w-full max-w-[80rem] px-4 sm:px-6 lg:px-8 ${dense ? "py-4" : "py-6 lg:py-8"}`}>
            {children}
          </main>
        </div>
      </div>
      {open ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button type="button" className="absolute inset-0 cursor-pointer bg-navy/55" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div id="contractor-nav" role="dialog" aria-modal="true" aria-label="Navigation" className="relative flex h-full w-[min(100%,18.5rem)] flex-col bg-navy text-on-navy shadow-[0_18px_48px_rgba(4,47,46,0.38)]">
            <SidebarBody
              nav={nav}
              pathname={pathname}
              name={name}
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
  name,
  email,
  signedIn,
  onNavigate,
  onClose,
}: {
  nav: ContractorNavItem[];
  pathname: string;
  name: string | null;
  email: string | null;
  signedIn: boolean;
  onNavigate?: () => void;
  onClose?: () => void;
}) {
  const shownEmail = visibleAccountEmail(email);
  const label = accountLabel(name, shownEmail);
  return (
    <>
      <div className="flex h-16 items-center justify-between gap-2 px-5">
        <Link
          href={signedIn ? "/dashboard" : "/"}
          className="inline-flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          onClick={onNavigate}
        >
          <span className="inline-flex size-9 items-center justify-center rounded-xl bg-white/8 ring-1 ring-white/10">
            <LogoMark className="size-6" />
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold tracking-tight">BidGap</span>
            <span className="block truncate text-[11px] text-navy-muted">Contractor finance</span>
          </span>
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
      <nav aria-label="Primary" className="flex flex-1 flex-col gap-1 px-3 py-3">
        <p className="px-3 pb-2 text-[11px] font-semibold tracking-[0.16em] text-navy-muted uppercase">Your work</p>
        {nav.map((item) => {
          const Icon = icons[item.id];
          const current = isCurrent(item, pathname);
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={current ? "page" : undefined}
              onClick={() => onNavigate?.()}
              className={`relative inline-flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                current ? "bg-white/12 font-semibold text-white" : "font-medium text-navy-muted hover:bg-white/8 hover:text-white"
              }`}
            >
              {current ? <span className="absolute top-2.5 bottom-2.5 left-0 w-0.5 rounded-full bg-brand-wash" aria-hidden="true" /> : null}
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-white/10 px-4 py-4">
        <div className="flex items-center gap-3 rounded-xl bg-white/6 px-3 py-3">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white/12 text-xs font-semibold text-white">
            {initials(label)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-white">{signedIn ? label : "Signed out"}</p>
            {shownEmail ? <p className="truncate text-[11px] text-navy-muted">{shownEmail}</p> : null}
          </div>
        </div>
        <Link
          href="/demo"
          onClick={onNavigate}
          className="mt-2 inline-flex min-h-11 items-center px-1 text-sm font-medium text-navy-muted underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Sample revision
        </Link>
        {signedIn ? <SignOutButton tone="sidebar" /> : null}
      </div>
    </>
  );
}

function accountLabel(name: string | null, email: string | null) {
  const trimmed = name?.trim() ?? "";
  if (trimmed && !/^(admin|user|authenticated|account|test)$/i.test(trimmed)) return trimmed;
  return email ?? "Your account";
}

function initials(label: string) {
  const parts = label.split(/[\s@._-]+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "B") + (parts[1]?.[0] ?? "");
  return letters.toUpperCase();
}

function sectionLabel(pathname: string) {
  if (pathname === "/dashboard") return "Overview";
  if (pathname.startsWith("/dashboard/jobs") || pathname.startsWith("/b/")) return "Jobs";
  if (pathname.startsWith("/dashboard/estimates")) return "Estimates";
  if (pathname.startsWith("/dashboard/intelligence")) return "Scope review";
  if (pathname.startsWith("/dashboard/rates")) return "Rate card";
  return "BidGap";
}

function isCurrent(item: ContractorNavItem, pathname: string) {
  if (item.id === "overview") return pathname === "/dashboard";
  if (item.id === "jobs") return pathname === "/dashboard/jobs" || pathname.startsWith("/b/");
  if (item.id === "estimates") return pathname === "/dashboard/estimates" || pathname.startsWith("/dashboard/estimates/");
  if (item.id === "intelligence") return pathname === "/dashboard/intelligence" || pathname.startsWith("/dashboard/intelligence/");
  if (item.id === "rates") return pathname === "/dashboard/rates" || pathname.startsWith("/dashboard/rates/");
  return pathname === item.href;
}
