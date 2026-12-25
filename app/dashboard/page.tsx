"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Home,
  Info,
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
  explainRankComparison,
} from "@/lib/engine";
import { formatINR, formatScore } from "@/lib/format";
import { useSureScore } from "@/lib/store/SureScoreProvider";

export default function DashboardPage() {
  const {
    state,
    evaluation,
    isCustomProfile,
    lastCompletedPulse,
    lastCompletedActionId,
    markActionDone,
    setConsentOpen,
    setYourNumbersOpen,
    backToDemoProfile,
  } = useSureScore();
  const { signals, ranked } = evaluation;
  const topAction = ranked[0];
  const secondAction = ranked[1];
  const cardA = state.snapshot.cards[0];
  const [whyTopOpen, setWhyTopOpen] = useState(false);

  const topComparison = useMemo(
    () =>
      topAction && secondAction
        ? explainRankComparison(topAction, secondAction)
        : null,
    [topAction, secondAction]
  );

  const baselineSnapshot = useMemo(() => {
    if (isCustomProfile && state.customBaselineSnapshot) {
      return state.customBaselineSnapshot;
    }
    return createSeedSnapshot();
  }, [isCustomProfile, state.customBaselineSnapshot]);

  const progress = useMemo(
    () => buildProgressSummary(state, baselineSnapshot, ENGINE_CONFIG),
    [state, baselineSnapshot]
  );

  const hasScoreHistory = state.snapshot.scoreTrend.length > 0 && baselineSnapshot.scoreTrend.length > 0;
  const hasPaymentHistory = state.snapshot.paymentHistory.length > 0;
  const hasEnquiriesData = !isCustomProfile;
  const hasTradelinesData = !isCustomProfile;

  const baselineTrend = baselineSnapshot.scoreTrend;
  const firstScore = baselineTrend[0]?.score ?? progress.baselineScore;
  const baselineDelta = progress.baselineScore - firstScore;
  const hasProjection = hasScoreHistory && progress.timeline.length > 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            {isCustomProfile ? "Dashboard · Your numbers" : "Dashboard · Demo profile"}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {isCustomProfile
              ? "Your action plan"
              : `Welcome back, ${state.snapshot.userName.split(" ")[0]}`}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isCustomProfile
              ? "Ranked steps based only on the card numbers you entered."
              : "Clear steps ranked from the demo profile so you can see what to do first."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setYourNumbersOpen(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            {isCustomProfile ? "Edit your numbers" : "Try with your numbers"}
          </button>

          {isCustomProfile ? (
            <button
              type="button"
              onClick={backToDemoProfile}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Back to demo profile
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setConsentOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2 font-medium text-sky-900 ring-1 ring-sky-200 transition hover:bg-sky-100"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
              {state.aaConsent.connected
                ? "Simulated bank link on"
                : "Simulated bank link paused"}
            </button>
          )}
        </div>
      </div>

      {/* 1. TOP ACTION FIRST */}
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
                  #1 Recommended step
                </span>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-teal-900 ring-1 ring-teal-200 tabular-nums">
                  Priority {formatScore(topAction.priorityScore)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 tabular-nums">
                  <Wallet className="h-3 w-3 text-teal-700" aria-hidden="true" />
                  Cash limit: {formatINR(state.snapshot.availableCash)}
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

              {/* Inline rationale + expandable Why #1? drawer */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setWhyTopOpen((open) => !open)}
                  aria-expanded={whyTopOpen}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1 text-xs font-semibold text-teal-900 ring-1 ring-inset ring-teal-200 transition hover:bg-white"
                >
                  <span>Why #1?</span>
                  {topComparison && (
                    <span className="hidden font-normal text-slate-600 sm:inline">
                      {topComparison.headline}
                    </span>
                  )}
                  {whyTopOpen ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
              </div>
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

          {whyTopOpen && (
            <div className="mt-4 space-y-2.5 border-t border-teal-200/70 pt-4 text-xs text-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  Formula: priority = points × P(success) × urgency ÷ effort
                </p>
                <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-semibold text-teal-900 ring-1 ring-teal-200">
                  {topAction.formula.expression}
                </span>
              </div>
              {topComparison && (
                <div className="flex flex-wrap gap-1.5">
                  {topComparison.bullets.map((b) => (
                    <span
                      key={b}
                      className="rounded-md bg-white px-2.5 py-1 text-[11px] font-medium text-teal-900 ring-1 ring-teal-200/70"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}
              <p className="text-slate-600">
                <strong className="font-medium text-slate-800">
                  If you mark this done:
                </strong>{" "}
                {topAction.id === "dispute-duplicate" ? (
                  <>
                    marks the dispute as filed (
                    <strong className="tabular-nums">
                      +{topAction.formula.points} pts pending
                    </strong>{" "}
                    until resolved, left out of projection).
                  </>
                ) : (
                  <>
                    adds{" "}
                    <strong className="tabular-nums">
                      +{topAction.appliedScoreDelta} pts
                    </strong>{" "}
                    (1-to-1 with its {topAction.formula.points} points, capped at 900).
                  </>
                )}{" "}
                <Link href="/plan" className="font-semibold text-teal-700 hover:underline">
                  See your next steps
                </Link>
                .
              </p>
            </div>
          )}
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
                No remaining suggested steps
              </h2>
              <p className="mt-1 text-sm text-emerald-900/85">
                Every action that fits within your available cash (
                {formatINR(state.snapshot.availableCash)}) is complete.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 2. UTILISATION AND SCORE */}
      <div className="grid gap-5 lg:grid-cols-12">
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
                {cardA?.name ?? "Your card"}
              </span>
            </div>

            <div className="pt-2">
              <UtilisationBar
                label={`${cardA?.name ?? "Your card"} utilisation`}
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
                  brings utilisation to the{" "}
                  <strong className="font-semibold text-slate-900">
                    {signals.utilisationTargetPct}% target
                  </strong>
                  . We never suggest paying more than the available cash you enter.
                </p>
              ) : (
                <p className="font-medium text-emerald-800">
                  You are within the {signals.utilisationTargetPct}% target.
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
            Try the payment slider
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>

        {/* Score Trend (Demo only — never invented for custom user numbers) */}
        <section
          aria-labelledby="score-trend-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
        >
          {hasScoreHistory ? (
            <>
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
                  Open simulator
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <ScoreTrendChart
                data={progress.chartData}
                hasProjection={hasProjection}
              />

              <p className="mt-2 text-xs text-slate-500">
                Baseline stays at 612. Each completed action adds its modelled points
                1-to-1 to both the score estimate and the dashed projection (capped at
                900). Not an official bureau score.
              </p>

              {/* Transparent score breakdown chip strip */}
              {hasProjection && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-200/80 bg-sky-50/50 px-3 py-2 text-[11px] tabular-nums">
                  <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-slate-800 ring-1 ring-slate-200">
                    {progress.baselineScore} baseline
                  </span>
                  {[...progress.timeline]
                    .reverse()
                    .filter((item) => !item.isDisputeFiled)
                    .map((item) => (
                      <span
                        key={item.id}
                        className="inline-flex items-center gap-1 text-sky-900"
                      >
                        <span className="text-slate-400">+</span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-medium ring-1 ring-sky-200">
                          {item.pointsAdded} {item.title.split(" ").slice(0, 2).join(" ")}
                        </span>
                      </span>
                    ))}
                  <span className="text-slate-400">=</span>
                  <span className="rounded-md bg-sky-700 px-2 py-0.5 font-bold text-white">
                    {progress.projectedScore}
                  </span>
                  {progress.pendingPointsTotal > 0 && (
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-900 ring-1 ring-amber-200">
                      +{progress.pendingPointsTotal} pending
                    </span>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="flex h-full flex-col justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <Info
                className="mx-auto h-6 w-6 text-slate-400"
                aria-hidden="true"
              />
              <h2
                id="score-trend-heading"
                className="mt-2.5 text-base font-semibold text-slate-900"
              >
                No credit score shown
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
                You entered your own card numbers without a bureau score, so SureScore
                does not invent one or guess a past trend.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
                <span className="rounded-full bg-white px-3 py-1 font-medium text-slate-700 ring-1 ring-slate-200">
                  No invented history
                </span>
                <span className="rounded-full bg-white px-3 py-1 font-medium text-slate-700 ring-1 ring-slate-200">
                  No assumed duplicates
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* 3. PROGRESS (shrinks to a single-line prompt until an action is done) */}
      <ProgressSection
        progress={progress}
        pulseKey={lastCompletedPulse}
        lastCompletedActionId={lastCompletedActionId}
        showScoreProjection={hasScoreHistory}
        showDisputes={hasTradelinesData}
      />

      {/* Signals Grid */}
      <section aria-label="Account summary">
        <div
          className={`grid gap-3.5 ${
            hasEnquiriesData ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2 lg:grid-cols-3"
          }`}
        >
          {hasPaymentHistory && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Payment streak</span>
                <Flame className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {signals.paymentStreakMonths} mo
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {signals.onTimePayments}/{signals.totalPayments} on time (
                {signals.onTimeRatePct}%)
              </p>
            </div>
          )}

          {hasEnquiriesData && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Recent credit checks</span>
                <SearchCheck className="h-4 w-4 text-amber-600" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {signals.enquiriesLast6Months}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                In the last 6 months (demo)
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">Autopay</span>
              {cardA?.autopayEnabled ? (
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
              )}
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">
              {cardA?.autopayEnabled ? "On" : "Off"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {cardA?.autopayEnabled
                ? "Automatic payment is turned on"
                : `Turn on before ${signals.nextDueLabel}`}
            </p>
          </div>

          {hasTradelinesData ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-medium">Duplicate entries</span>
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
                  ? "Flagged to dispute"
                  : "Dispute filed — not resolved yet"}
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">Next due date</span>
                  <CalendarDays className="h-4 w-4 text-teal-700" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {signals.nextDueLabel}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  Balance {formatINR(cardA?.balance ?? 0)}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium">Available cash</span>
                  <Wallet className="h-4 w-4 text-teal-700" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {formatINR(state.snapshot.availableCash)}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Max suggested payment
                </p>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Payment Calendar & History (only shown when real/demo history exists) */}
      {hasPaymentHistory && (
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
              <strong className="text-slate-800">{signals.nextDueLabel}</strong> (
              {cardA?.name})
            </span>
            <Link
              href="/log"
              className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900"
            >
              View past steps
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}

      {/* Link to Lower your loan rate estimator */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Home className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Better credit can help you ask for a better rate
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Compare your current home loan rate with a target rate you type in, check
                net savings after any switching fee, and copy an editable request email.
                A better credit score does not guarantee a lower rate.
              </p>
            </div>
          </div>

          <Link
            href="/lower-rate"
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-2 text-sm font-semibold text-teal-800 transition hover:bg-teal-100/70"
          >
            Lower your loan rate
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
