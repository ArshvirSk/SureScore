import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronRight,
  Clock3,
  Database,
  EyeOff,
  FileCheck2,
  Home,
  ListX,
  ShieldBan,
  ShieldCheck,
  Stethoscope,
  Zap,
} from "lucide-react";

import { LandingHeroPreview } from "@/components/LandingHeroPreview";
import {
  ENGINE_CONFIG,
  MANDATORY_DISCLAIMER,
  createSeedSnapshot,
  evaluatePlan,
} from "@/lib/engine";
import { formatScore } from "@/lib/format";

const PROBLEMS = [
  {
    number: "01",
    icon: EyeOff,
    title: "Opaque score",
    description:
      "A single three-digit number doesn't tell you which balance, due date, or duplicate record should drive your next step.",
  },
  {
    number: "02",
    icon: ListX,
    title: "Scattered actions",
    description:
      "Generic checklists leave you guessing what to do first — or suggest paying more than the available cash you have on hand.",
  },
  {
    number: "03",
    icon: Clock3,
    title: "Delayed feedback",
    description:
      "Bureau cycles lag by weeks. Without a clear action log and baseline-vs-projected tracking, it is hard to see what changed and what is still pending.",
  },
];

const LOOP_STEPS = [
  {
    id: "connect",
    step: "1",
    label: "Connect",
    note: "Simulated AA inputs",
    icon: Database,
  },
  {
    id: "diagnose",
    step: "2",
    label: "Diagnose",
    note: "Utilisation & streak",
    icon: Stethoscope,
  },
  {
    id: "guardrails",
    step: "3",
    label: "Guardrails",
    note: "Cash safety filter",
    icon: ShieldCheck,
  },
  {
    id: "prioritize",
    step: "4",
    label: "Prioritize",
    note: "Formula ranking",
    icon: BarChart3,
  },
  {
    id: "act",
    step: "5",
    label: "Act",
    note: "Safe one-time check-off",
    icon: Zap,
  },
  {
    id: "learn",
    step: "6",
    label: "Learn",
    note: "Saved step history",
    icon: BookOpen,
  },
];

export default function LandingPage() {
  const seed = createSeedSnapshot();
  const seededPlan = evaluatePlan(seed, [], {}, ENGINE_CONFIG);
  const blockedFullPay = seededPlan.rejected.find(
    (r) => r.action.id === "pay-full-card-a"
  );

  return (
    <div>
      {/* Band 1 — Two-Column Hero (white with subtle teal gradient wash) */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-teal-50/75 via-white to-white">
        <div
          className="pointer-events-none absolute -top-24 right-[-120px] h-96 w-96 rounded-full bg-teal-200/30 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left column: Headline, value prop, CTAs */}
            <div className="animate-sure-fade-up space-y-6 lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-teal-800 shadow-xs ring-1 ring-inset ring-teal-200">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-600" aria-hidden="true" />
                Explainable credit coaching
              </span>

              <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[52px] lg:leading-[1.07]">
                A smarter path to a better credit score
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                SureScore turns your credit card numbers into a clear, ranked action
                plan — showing the simple formula behind each step and never
                suggesting a payment larger than the available cash you enter.
              </p>

              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center">
                <Link
                  href="/dashboard"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
                >
                  Try the demo
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/how-it-works"
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  How it works
                </Link>
              </div>

              <p className="text-xs text-slate-500">
                Drag the payment slider in the preview to see live engine ranking and
                utilisation before opening the full demo.
              </p>
            </div>

            {/* Right column: Interactive product preview built from real components */}
            <div className="lg:col-span-6">
              <LandingHeroPreview />
            </div>
          </div>
        </div>
      </section>

      {/* Band 2 — Three Problems (#F6F7F9) */}
      <section
        aria-labelledby="problems-heading"
        className="border-b border-slate-200/80 bg-[#F6F7F9]"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">
              The problem
            </p>
            <h2
              id="problems-heading"
              className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
            >
              Why credit improvement feels like guesswork
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Knowing a score is low is easy. Knowing the safest, highest-leverage next
              step — and why it beats the alternatives — is the missing layer.
            </p>
          </div>

          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {PROBLEMS.map((problem) => {
              const Icon = problem.icon;
              return (
                <article
                  key={problem.title}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-100">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-400">
                      {problem.number}
                    </span>
                  </div>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">
                    {problem.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {problem.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Band 3 — Visual 6-step Loop (white) */}
      <section
        aria-labelledby="loop-heading"
        className="border-b border-slate-200/80 bg-white"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">
                How the model works
              </p>
              <h2
                id="loop-heading"
                className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
              >
                One repeatable six-step loop
              </h2>
              <p className="mt-3 text-base text-slate-600">
                From sample or self-entered inputs to a saved action — every step
                follows visible rules you can inspect.
              </p>
            </div>

            <Link
              href="/how-it-works"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2 text-sm font-semibold text-teal-800 transition hover:bg-teal-100/70"
            >
              Inspect live pipeline
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <Link
            href="/how-it-works"
            aria-label="Explore the interactive six-step model flow"
            className="mt-9 block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <ol className="flex flex-col items-stretch gap-1.5 lg:flex-row lg:items-stretch lg:gap-2">
              {LOOP_STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.id}
                    className="flex flex-col items-center lg:flex-1 lg:flex-row lg:items-stretch"
                  >
                    <div className="flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 transition hover:border-teal-400 hover:bg-teal-50/60 lg:flex-col lg:items-start lg:gap-3 lg:p-4">
                      <div className="flex w-auto items-center justify-between gap-2 lg:w-full">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 shadow-xs ring-1 ring-slate-200">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span className="hidden rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-500 ring-1 ring-slate-200 lg:inline-flex">
                          0{step.step}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 lg:hidden">
                          Step {step.step}
                        </p>
                        <span className="block text-base font-bold text-slate-900">
                          {step.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-600">
                          {step.note}
                        </span>
                      </div>
                    </div>

                    {index < LOOP_STEPS.length - 1 && (
                      <div
                        className="flex shrink-0 items-center justify-center py-0.5 text-teal-600/60 lg:px-0.5 lg:py-0"
                        aria-hidden="true"
                      >
                        <ChevronDown className="h-5 w-5 lg:hidden" />
                        <ChevronRight className="hidden h-5 w-5 lg:block" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Link>
        </div>
      </section>

      {/* Band 4 — Why you can trust it (#F6F7F9) */}
      <section
        aria-labelledby="trust-heading"
        className="border-b border-slate-200/80 bg-[#F6F7F9]"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">
              Built for transparency
            </p>
            <h2
              id="trust-heading"
              className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
            >
              Why you can trust it
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Every number below comes straight from the live scoring rules — no
              hidden weights, no guesswork.
            </p>
          </div>

          <div className="mt-9 grid gap-5 lg:grid-cols-3">
            {/* Visible Formula */}
            <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-100">
                <Calculator className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Visible formula
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Every action is ranked with one simple, open formula:
              </p>
              <p className="mt-3 rounded-xl bg-slate-900 px-3.5 py-2.5 font-mono text-xs font-medium text-teal-200">
                priority = points × P(success) × urgency ÷ effort
              </p>
              <ul className="mt-3.5 space-y-1.5 text-xs text-slate-700">
                {seededPlan.ranked.map((action) => (
                  <li
                    key={action.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <span className="truncate font-medium">{action.shortTitle}</span>
                    <span className="shrink-0 font-mono font-bold text-teal-800 tabular-nums">
                      {formatScore(action.priorityScore)}
                    </span>
                  </li>
                ))}
              </ul>
            </article>

            {/* Safety Guardrails */}
            <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-100">
                <ShieldBan className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Respects your cash limit
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                The engine never suggests paying more than the available cash you
                enter — over-limit options are held back before ranking.
              </p>
              {blockedFullPay && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/75 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-rose-950">
                      {blockedFullPay.action.title}
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-rose-800 ring-1 ring-rose-200">
                      Held back
                    </span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-rose-900/90">
                    {blockedFullPay.reason}
                  </p>
                </div>
              )}
              <p className="mt-auto pt-4 text-xs font-medium text-slate-500">
                Also checks for zero or negative amounts and prevents suggesting more
                than your current card balance.
              </p>
            </article>

            {/* Decision Log */}
            <article className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-100">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-5 text-lg font-bold text-slate-900">
                Saved history of every step
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Every suggestion and every step you mark done is recorded with the
                time and before-and-after numbers so nothing gets lost.
              </p>
              <dl className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Clicking Done twice</dt>
                  <dd className="font-semibold text-emerald-800">Counted once</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Your numbers</dt>
                  <dd className="font-semibold text-slate-900">
                    Stay in this browser
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Reset option</dt>
                  <dd className="font-semibold text-slate-900">Anytime</dd>
                </div>
              </dl>
              <Link
                href="/how-it-works"
                className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-teal-700 hover:text-teal-900"
              >
                See technical details
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* Band 4.5 — Home loan rate link strip (white) */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-14">
          <div className="flex flex-col gap-5 rounded-2xl border border-teal-200/80 bg-teal-50/50 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-teal-700 ring-1 ring-teal-200">
                <Home className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900 sm:text-xl">
                  Better credit can help you ask for a better rate
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
                  Estimate how much a lower home loan rate could save on EMI or tenure
                  after any switching fee, and copy an editable email to ask your lender.
                  Estimates only — a better score does not guarantee a lower rate.
                </p>
              </div>
            </div>

            <Link
              href="/lower-rate"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800"
            >
              Lower your loan rate
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Band 5 — Closing "Try the demo" band (deep teal) */}
      <section className="bg-teal-950 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center sm:px-6 sm:py-20">
          <div className="mx-auto max-w-2xl space-y-5">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Try the demo with seeded data
            </h2>
            <p className="text-base leading-relaxed text-teal-100/90">
              Explore the sample profile or plug in your own card limit, balance,
              available cash, due date, and autopay setting. Reset anytime — no
              signup required.
            </p>
            <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
              <Link
                href="/dashboard"
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-teal-950 shadow-sm transition hover:bg-teal-50"
              >
                Try the demo
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-teal-700 bg-teal-900/60 px-6 py-3 text-sm font-semibold text-white transition hover:bg-teal-900"
              >
                See how it works
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer with mandatory illustrative-estimate disclaimer */}
      <footer className="border-t border-slate-800 bg-slate-950 text-slate-300">
        <div className="mx-auto max-w-6xl px-4 py-8 text-xs sm:px-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-semibold text-white">{MANDATORY_DISCLAIMER}.</p>
            <Link
              href="/how-it-works"
              className="text-teal-300 hover:text-teal-200 hover:underline"
            >
              How the rules work
            </Link>
          </div>
          <p className="mt-2 leading-relaxed text-slate-400">
            The 30% utilisation target is a product design choice, not a CIBIL rule.
            Sample data and bank link screens are simulated and stay inside your
            browser.
          </p>
        </div>
      </footer>
    </div>
  );
}
