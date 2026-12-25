"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Workflow,
  X,
} from "lucide-react";

import { useSureScore } from "@/lib/store/SureScoreProvider";

import { AAConsentModal } from "./AAConsentModal";
import { DisclaimerBanner } from "./DisclaimerBanner";
import { YourNumbersModal } from "./YourNumbersModal";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", shortLabel: "Dash", icon: LayoutDashboard },
  { href: "/how-it-works", label: "How it works", shortLabel: "How", icon: Workflow },
  { href: "/plan", label: "Action Plan", shortLabel: "Plan", icon: ListChecks },
  {
    href: "/simulator",
    label: "Simulator",
    shortLabel: "Simulate",
    icon: SlidersHorizontal,
  },
  { href: "/log", label: "Decision Log", shortLabel: "Log", icon: ClipboardList },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const {
    state,
    isCustomProfile,
    resetDemo,
    backToDemoProfile,
    setConsentOpen,
    setYourNumbersOpen,
    toastMessage,
    dismissToast,
  } = useSureScore();

  if (isLanding) {
    return (
      <div className="flex min-h-screen flex-col bg-white">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <DisclaimerBanner />

          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link
              href="/"
              aria-label="SureScore home"
              className="flex items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="SureScore"
                className="h-8 w-auto sm:h-9"
              />
            </Link>

            <nav aria-label="Landing navigation" className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              <Link
                href="/how-it-works"
                className="inline-flex min-h-[38px] items-center whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 sm:min-h-[40px] sm:px-3 sm:text-sm"
              >
                How it works
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex min-h-[38px] items-center whitespace-nowrap rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-teal-800 sm:min-h-[40px] sm:px-4 sm:text-sm"
              >
                Try the demo
              </Link>
            </nav>
          </div>
        </header>

        <main className="w-full flex-1">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7F9]">
      {/* Top sticky chrome */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <DisclaimerBanner />

        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4 lg:gap-5">
            <Link
              href="/"
              className="flex items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-mark.png"
                alt=""
                aria-hidden="true"
                className="h-9 w-9 shrink-0 rounded-lg bg-white p-0.5 shadow-xs ring-1 ring-slate-200/80"
              />
              <div className="leading-tight">
                <span className="block text-[15px] font-bold tracking-tight text-[#081B33]">
                  Sure<span className="text-[#00A870]">Score</span>
                </span>
                <span className="block text-[11px] font-medium text-slate-500">
                  {isCustomProfile ? "Your numbers" : "Action planner"}
                </span>
              </div>
            </Link>

            {/* Desktop navigation */}
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 lg:flex"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition xl:gap-2 xl:px-3 ${
                      active
                        ? "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConsentOpen(true)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                state.aaConsent.connected
                  ? "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-200 hover:bg-sky-100"
                  : "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-200 hover:bg-amber-100"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">
                {state.aaConsent.connected
                  ? "AA Connected (Simulated)"
                  : "Connect AA (Simulated)"}
              </span>
              <span className="xl:hidden">AA Mock</span>
            </button>

            <button
              type="button"
              onClick={resetDemo}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 sm:px-3"
              aria-label="Reset demo to seeded data"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Reset demo</span>
              <span className="sm:hidden">Reset</span>
            </button>
          </div>
        </div>
      </header>

      {/* Custom profile banner */}
      {isCustomProfile && (
        <div className="border-b border-teal-200 bg-teal-50/90 px-4 py-2.5">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs text-teal-950">
            <span>
              <strong>Using your own numbers</strong> — kept in this browser only. No
              score, payment history, or duplicate record is assumed.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setYourNumbersOpen(true)}
                className="rounded-lg border border-teal-300 bg-white px-2.5 py-1 font-semibold text-teal-900 transition hover:bg-teal-100/60"
              >
                Edit numbers
              </button>
              <button
                type="button"
                onClick={backToDemoProfile}
                className="rounded-lg bg-teal-700 px-2.5 py-1 font-semibold text-white transition hover:bg-teal-800"
              >
                Back to demo profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main page content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 sm:px-6 lg:pb-10 lg:pt-7">
        {children}
      </main>

      {/* Mobile bottom tab navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition ${
                  active ? "text-teal-700" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? "stroke-[2.25]" : ""}`}
                  aria-hidden="true"
                />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Toast feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg lg:bottom-6"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2
              className="h-4 w-4 shrink-0 text-emerald-400"
              aria-hidden="true"
            />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="rounded p-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Simulated Account Aggregator Consent Modal */}
      <AAConsentModal />

      {/* Try with your numbers form modal */}
      <YourNumbersModal />
    </div>
  );
}
