"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Flame,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";

import { ProgressSection } from "@/components/ProgressSection";
import { ScoreTrendChart } from "@/components/ScoreTrendChart";
import { UtilisationBar } from "@/components/UtilisationBar";
import {
  ENGINE_CONFIG,
  buildProgressSummary,
  createSeedSnapshot,
} from "@/lib/engine";
import { formatINR, formatScore } from "@/lib/format";
import { useSureScore } from "@/lib/store/SureScoreProvider";

export default function DashboardPage() {
  const {
    state,
    evaluation,
    lastCompletedPulse,
    lastCompletedActionId,
    markActionDone,
    setConsentOpen,
  } = useSureScore();
  const { signals, ranked } = evaluation;
  const topAction = ranked[0];
  const cardA = state.snapshot.cards[0];

  const baselineSnapshot = useMemo(() => createSeedSnapshot(), []);
  const progress = useMemo(
    () => buildProgressSummary(state, baselineSnapshot, ENGINE_CONFIG),
    [state, baselineSnapshot]
  );

  const baselineTrend = baselineSnapshot.scoreTrend;
  const firstScore = baselineTrend[0]?.score ?? progress.baselineScore;
  const baselineDelta = progress.baselineScore - firstScore;
  const hasProjection = progress.timeline.length > 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Dashboard · Seeded demo profile
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Welcome back, {state.snapshot.userName.split(" ")[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Deterministic coaching powered by transparent rules (config v
            {ENGINE_CONFIG.version}). No ML.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 font-medium text-slate-700 ring-1 ring-slate-200 tabular-nums">
            <Wallet className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Available cash:{" "}
            <strong className="text-slate-900">
              {formatINR(state.snapshot.availableCash)}
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setConsentOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1.5 font-medium text-sky-900 ring-1 ring-sky-200 transition hover:bg-sky-100"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
            {state.aaConsent.connected
              ? "AA consent active (simulated)"
              : "Review AA consent (simulated)"}
          </button>
        </div>
      </div>

      {/* Your progress section near the top */}
      <ProgressSection
        progress={progress}
        pulseKey={lastCompletedPulse}
        lastCompletedActionId={lastCompletedActionId}
      />

      {/* Top Action Hero Card */}
      {topAction ? (
        <section
          aria-labelledby="top-action-heading"
          className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/90 via-white to-white p-5 shadow-sm sm:p-6"
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  #1 Recommended Action
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-teal-900 ring-1 ring-teal-200 tabular-nums">
                  Priority {formatScore(topAction.priorityScore)}
                </span>
                <span className="font-mono text-[11px] text-slate-600">
                  {topAction.formula.expression}
                </span>
              </div>

              <h2
                id="top-action-heading"
                className="text-xl font-bold text-slate-900 sm:text-2xl"
              >
                {topAction.title}
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-700">
                {topAction.summary}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row lg:shrink-0">
              <button
                type="button"
                onClick={() => markActionDone(topAction.id)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Mark done
              </button>
              <Link
                href="/plan"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                See full plan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-lg font-bold text-emerald-950">
                All safe actions completed
              </h2>
              <p className="mt-1 text-sm text-emerald-900/85">
                No further eligible actions remain within your available cash guardrail (
                {formatINR(state.snapshot.availableCash)}). Inspect the Decision Log or
                reset the demo to replay.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Primary Grid: Score Trend + Utilisation */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Score Trend */}
        <section
          aria-labelledby="score-trend-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
        >
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="score-trend-heading"
                className="text-sm font-semibold text-slate-700"
              >
                Score trend{" "}
                <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-200">
                  Illustrative
                </span>
              </h2>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-2.5">
                <span className="text-4xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {progress.baselineScore}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  baseline / 900
                </span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 tabular-nums">
                  {baselineDelta >= 0 ? `+${baselineDelta}` : baselineDelta} pts (6 mo)
                </span>
                {hasProjection && (
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-900 ring-1 ring-inset ring-sky-200 tabular-nums">
                    Illustrative projection: {progress.projectedScore}
                    {progress.isCappedAtMax ? " (capped at 900)" : ""}
                  </span>
                )}
              </div>
            </div>
            <Link
              href="/simulator"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
            >
              Try what-if simulator
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <ScoreTrendChart data={progress.chartData} hasProjection={hasProjection} />

          <p className="mt-2 text-xs text-slate-500">
            Baseline stays fixed at 612. The dashed line adds completed actions&apos;
            modelled points separately, capped at 900. Not an official bureau score.
          </p>
        </section>

        {/* Utilisation */}
        <section
          aria-labelledby="utilisation-heading"
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2
                  id="utilisation-heading"
                  className="text-sm font-semibold text-slate-700"
                >
                  Credit utilisation
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {signals.utilisationPct}% today · {signals.utilisationTargetPct}% target
                </p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                {cardA?.name ?? "Card A"}
              </span>
            </div>

            <div className="pt-2">
              <UtilisationBar
                utilisationPct={signals.utilisationPct}
                targetPct={signals.utilisationTargetPct}
                balance={signals.totalBalance}
                limit={signals.totalLimit}
                showDesignNote={false}
              />
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
              {signals.amountToReachTarget > 0 ? (
                <p>
                  Paying{" "}
                  <strong className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(signals.amountToReachTarget)}
                  </strong>{" "}
                  reaches the{" "}
                  <strong className="font-semibold text-slate-900">
                    {signals.utilisationTargetPct}% target
                  </strong>
                  . Engine recommends{" "}
                  <strong className="font-semibold text-slate-900 tabular-nums">
                    {formatINR(ENGINE_CONFIG.payCardA.defaultAmount)}
                  </strong>{" "}
                  as a safe step within cash limits.
                </p>
              ) : (
                <p className="font-medium text-emerald-800">
                  You are within the {signals.utilisationTargetPct}% coaching target.
                </p>
              )}
              <p className="mt-1.5 font-medium text-slate-600">
                Note: The 30% target is a design choice, not a CIBIL rule.
              </p>
            </div>
          </div>

          <Link
            href="/simulator"
            className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-2 text-sm font-semibold text-teal-800 transition hover:bg-teal-100/70"
          >
            Slide payment amount live
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </div>

      {/* Signals Grid */}
      <section aria-label="Credit health signals">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Payment streak</span>
              <Flame className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {signals.paymentStreakMonths} mo
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {signals.onTimePayments}/{signals.totalPayments} on-time (
              {signals.onTimeRatePct}%)
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Recent enquiries</span>
              <SearchCheck className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {signals.enquiriesLast6Months}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Last 6 months (mock bureau)
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Autopay status</span>
              {cardA?.autopayEnabled ? (
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
              )}
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {cardA?.autopayEnabled ? "Active" : "Off"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {cardA?.autopayEnabled
                ? "Protected before due date"
                : `Turn on before ${signals.nextDueLabel}`}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Duplicate tradelines</span>
              {signals.duplicateTradelineCount > 0 ? (
                <AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-sky-700" aria-hidden="true" />
              )}
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
              {signals.duplicateTradelineCount > 0
                ? signals.duplicateTradelineCount
                : `${progress.now.openDisputes} filed`}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {signals.duplicateTradelineCount > 0
                ? "Flagged for bureau dispute"
                : "Dispute filed — not resolved yet"}
            </p>
          </div>
        </div>
      </section>

      {/* Payment Calendar & History */}
      <section
        aria-labelledby="payment-calendar-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="payment-calendar-heading"
                className="text-base font-semibold text-slate-900"
              >
                Payment calendar
              </h2>
              <p className="text-xs text-slate-500">
                12-month repayment record and upcoming due date for {cardA?.name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
            <span className="font-semibold">Next due: {signals.nextDueLabel}</span>
            <span className="text-amber-700">·</span>
            <span className="tabular-nums">
              Balance {formatINR(cardA?.balance ?? 0)}
            </span>
            <span className="text-amber-700">·</span>
            <span className="tabular-nums">
              Min due {formatINR(cardA?.minDue ?? 0)}
            </span>
          </div>
        </div>

        {/* 12-month visual grid */}
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-12">
          {state.snapshot.paymentHistory.map((record) => {
            const onTime = record.status === "on_time";
            return (
              <div
                key={record.id}
                className={`rounded-xl border p-2.5 text-center ${
                  onTime
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                    : "border-rose-200 bg-rose-50/80 text-rose-950"
                }`}
              >
                <span className="block text-[11px] font-semibold">
                  {record.label}
                </span>
                <span className="mt-1 inline-flex items-center justify-center gap-0.5 text-[10px] font-semibold">
                  {onTime ? (
                    <>
                      <CheckCircle2
                        className="h-3 w-3 text-emerald-700"
                        aria-hidden="true"
                      />
                      On time
                    </>
                  ) : (
                    <>
                      <AlertTriangle
                        className="h-3 w-3 text-rose-700"
                        aria-hidden="true"
                      />
                      30d late
                    </>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Upcoming cycle:{" "}
            <strong className="text-slate-800">5 January 2027</strong> (Card A)
          </span>
          <Link
            href="/log"
            className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900"
          >
            View decision log
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
