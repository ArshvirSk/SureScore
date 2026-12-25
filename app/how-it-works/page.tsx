"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  Play,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Square,
  Stethoscope,
  Zap,
} from "lucide-react";

import {
  ENGINE_CONFIG,
  FlowStepId,
  ML_MODEL,
  ML_PROXY_NOTICE,
  ML_SHADOW_REASON,
  POINTS_TO_SCORE_RULE,
  buildModelFlow,
} from "@/lib/engine";
import { formatINR, formatScore, formatTimestamp } from "@/lib/format";
import { useSureScore } from "@/lib/store/SureScoreProvider";

const STEP_ICONS: Record<FlowStepId, typeof Database> = {
  connect: Database,
  diagnose: Stethoscope,
  guardrails: ShieldCheck,
  prioritize: BarChart3,
  act: Zap,
  learn: BookOpen,
};

const WALKTHROUGH_INTERVAL_MS = 2200;

export default function HowItWorksPage() {
  const { state, evaluation, markActionDone, setConsentOpen } = useSureScore();
  const flow = useMemo(
    () => buildModelFlow(state, evaluation, ENGINE_CONFIG),
    [state, evaluation]
  );

  const [selectedStepId, setSelectedStepId] = useState<FlowStepId>("connect");
  const [isPlaying, setIsPlaying] = useState(false);

  const selectedIndex = flow.steps.findIndex((s) => s.id === selectedStepId);
  const activeStep = flow.steps[selectedIndex] ?? flow.steps[0];

  useEffect(() => {
    if (!isPlaying) return;

    const timer = window.setInterval(() => {
      setSelectedStepId((current) => {
        const idx = flow.steps.findIndex((s) => s.id === current);
        if (idx === -1 || idx >= flow.steps.length - 1) {
          setIsPlaying(false);
          return flow.steps[flow.steps.length - 1].id;
        }
        return flow.steps[idx + 1].id;
      });
    }, WALKTHROUGH_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isPlaying, flow.steps]);

  const handleToggleWalkthrough = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    setSelectedStepId("connect");
    setIsPlaying(true);
  };

  const handleSelectStep = (stepId: FlowStepId) => {
    setIsPlaying(false);
    setSelectedStepId(stepId);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            How it works · Live engine pipeline
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            From raw data to next action
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Every step below is computed directly from your live state and{" "}
            <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800">
              config v{flow.configVersion}
            </span>
            . Click any step to inspect its inputs, rule, and output.
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleWalkthrough}
          aria-pressed={isPlaying}
          className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            isPlaying
              ? "border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
              : "bg-teal-700 text-white shadow-sm hover:bg-teal-800"
          }`}
        >
          {isPlaying ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              Stop walkthrough ({selectedIndex + 1}/6)
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Play walkthrough
            </>
          )}
        </button>
      </div>

      {/* Connected Pipeline Diagram: Vertical on mobile, Horizontal on desktop */}
      <section aria-label="SureScore model flow diagram">
        <ol className="flex flex-col items-stretch gap-1 lg:flex-row lg:items-stretch lg:gap-1.5">
          {flow.steps.map((step, index) => {
            const Icon = STEP_ICONS[step.id];
            const isSelected = step.id === activeStep.id;
            const isCompletedInWalkthrough = isPlaying && index < selectedIndex;

            return (
              <li
                key={step.id}
                className="flex flex-col items-center lg:flex-1 lg:flex-row lg:items-stretch"
              >
                <button
                  type="button"
                  onClick={() => handleSelectStep(step.id)}
                  aria-pressed={isSelected}
                  aria-current={isSelected ? "step" : undefined}
                  className={`flex w-full flex-col justify-between rounded-2xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-teal-600 bg-teal-50/90 shadow-sm ring-2 ring-teal-500/25"
                      : isCompletedInWalkthrough
                        ? "border-emerald-300 bg-emerald-50/40"
                        : "border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50/70"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                        isSelected
                          ? "bg-teal-700 text-white"
                          : isCompletedInWalkthrough
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {step.badgeText}
                    </span>
                  </div>

                  <div className="mt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Step {step.number}
                    </p>
                    <h2 className="text-sm font-bold text-slate-900">
                      {step.title}
                    </h2>
                    <p className="mt-1 truncate text-xs font-medium text-teal-800 tabular-nums">
                      {step.shortMetric}
                    </p>
                  </div>
                </button>

                {/* Connector arrow */}
                {index < flow.steps.length - 1 && (
                  <div
                    className={`flex shrink-0 items-center justify-center py-0.5 lg:px-0.5 lg:py-0 ${
                      isCompletedInWalkthrough || isSelected
                        ? "text-teal-600"
                        : "text-slate-300"
                    }`}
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
      </section>

      {/* Active Step Inspector Panel */}
      <section
        aria-live="polite"
        aria-labelledby="step-panel-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
              {(() => {
                const ActiveIcon = STEP_ICONS[activeStep.id];
                return <ActiveIcon className="h-5 w-5" aria-hidden="true" />;
              })()}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="step-panel-heading"
                  className="text-lg font-bold text-slate-900"
                >
                  {activeStep.number}. {activeStep.title}
                </h2>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-200">
                  {activeStep.badgeText}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Live engine inspection · config v{flow.configVersion}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={selectedIndex <= 0}
              onClick={() => handleSelectStep(flow.steps[selectedIndex - 1].id)}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={selectedIndex >= flow.steps.length - 1}
              onClick={() => handleSelectStep(flow.steps[selectedIndex + 1].id)}
              className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        {/* Inputs / Rule / Output triad */}
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Inputs
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {activeStep.inputsSummary}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Rule
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              {activeStep.ruleSummary}
            </p>
          </div>
          <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wide text-teal-800">
              Output
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-800">
              {activeStep.outputSummary}
            </p>
          </div>
        </div>

        {/* Live data body driven strictly by engine output */}
        <div className="mt-5">
          {activeStep.id === "connect" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-900 ring-1 ring-inset ring-sky-200">
                  Simulated Account Aggregator inputs — no real bank or bureau API
                </span>
                <button
                  type="button"
                  onClick={() => setConsentOpen(true)}
                  className="text-xs font-semibold text-teal-700 hover:text-teal-900"
                >
                  Open AA consent screen
                </button>
              </div>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: `${flow.connect.cardName} limit`, value: formatINR(flow.connect.limit) },
                  { label: `${flow.connect.cardName} balance`, value: formatINR(flow.connect.balance) },
                  { label: "Available cash", value: formatINR(flow.connect.availableCash) },
                  { label: "Next due date", value: flow.connect.nextDueLabel },
                  { label: "Enquiries (6 mo)", value: String(flow.connect.enquiriesLast6Months) },
                  { label: "Autopay", value: flow.connect.autopayEnabled ? "Active" : "Off" },
                  { label: "Tradelines", value: `${flow.connect.totalTradelines} total` },
                  {
                    label: "Duplicate entries",
                    value:
                      flow.connect.activeDuplicateTradelines > 0
                        ? `${flow.connect.activeDuplicateTradelines} active`
                        : `${flow.connect.disputedTradelines} disputed`,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <dt className="text-[11px] text-slate-500">{item.label}</dt>
                    <dd className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {activeStep.id === "diagnose" && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Utilisation</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                  {flow.diagnose.utilisationPct}%
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Target {flow.diagnose.utilisationTargetPct}% (design choice, not a CIBIL rule). Gap:{" "}
                  <strong className="tabular-nums">{flow.diagnose.utilisationGapPct}%</strong>.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Payment streak</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                  {flow.diagnose.paymentStreakMonths} mo
                </p>
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  {flow.diagnose.onTimePayments}/{flow.diagnose.totalPayments} on-time ({flow.diagnose.onTimeRatePct}%)
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-medium text-slate-500">Recent enquiries</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                  {flow.diagnose.enquiriesLast6Months}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  In the last 6 months · {flow.diagnose.duplicateTradelineCount} active duplicate
                </p>
              </div>
            </div>
          )}

          {activeStep.id === "guardrails" && (
            <ul className="space-y-2">
              {flow.guardrailAudit.map((item) => {
                const passed = item.status === "passed";
                return (
                  <li
                    key={item.action.id}
                    className={`flex flex-col gap-2 rounded-xl border px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between ${
                      passed
                        ? "border-emerald-200 bg-emerald-50/50"
                        : "border-rose-200 bg-rose-50/60"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {passed ? (
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                          aria-hidden="true"
                        />
                      ) : (
                        <ShieldBan
                          className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                          aria-hidden="true"
                        />
                      )}
                      <div>
                        <p className="font-semibold text-slate-900">
                          {item.action.title}
                        </p>
                        <p className="mt-0.5 text-slate-600">{item.reason}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.ruleId && (
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-rose-800 ring-1 ring-rose-200">
                          {item.ruleId}
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          passed
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {passed ? "Passed" : "Rejected"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {activeStep.id === "prioritize" && (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              {flow.prioritize.length > 0 ? (
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Rank</th>
                      <th className="px-3.5 py-2.5">Action</th>
                      <th className="px-3.5 py-2.5 text-right">Points</th>
                      <th className="px-3.5 py-2.5 text-right">P(success)</th>
                      <th className="px-3.5 py-2.5 text-right">Urgency</th>
                      <th className="px-3.5 py-2.5 text-right">Effort</th>
                      <th className="px-3.5 py-2.5 text-right">Priority</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {flow.prioritize.map((action) => (
                      <tr key={action.id} className={action.rank === 1 ? "bg-teal-50/40" : ""}>
                        <td className="px-3.5 py-3 font-bold text-slate-700 tabular-nums">
                          #{action.rank}
                        </td>
                        <td className="px-3.5 py-3">
                          <span className="block font-semibold text-slate-900">
                            {action.title}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            {action.formula.expression}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                          {action.formula.points}
                        </td>
                        <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                          {action.formula.probabilityOfSuccess.toFixed(1)}
                        </td>
                        <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                          {action.formula.urgency.toFixed(1)}
                        </td>
                        <td className="px-3.5 py-3 text-right tabular-nums text-slate-700">
                          {action.formula.effort}
                        </td>
                        <td className="px-3.5 py-3 text-right text-sm font-bold text-teal-800 tabular-nums">
                          {formatScore(action.priorityScore)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="p-4 text-xs text-slate-600">
                  No eligible actions left to prioritize. Reset the demo to replay.
                </p>
              )}
            </div>
          )}

          {activeStep.id === "act" &&
            (flow.act.topAction ? (
              <div className="flex flex-col gap-4 rounded-xl border border-teal-200 bg-teal-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      Current top action
                    </span>
                    <span className="font-mono text-xs text-slate-700">
                      {flow.act.topAction.formula.expression}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {flow.act.topAction.title}
                  </h3>
                  <p className="text-xs text-slate-700">
                    {flow.act.topAction.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => markActionDone(flow.act.topAction!.id)}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Mark done
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                All safe actions are completed ({flow.act.completedCount} done). Click{" "}
                <strong>Reset demo</strong> in the header to replay from the seeded profile.
              </div>
            ))}

          {activeStep.id === "learn" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Latest {flow.learn.recentEntries.length} of {flow.learn.totalEntries} decision log entries
                </span>
                <Link
                  href="/log"
                  className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900"
                >
                  Open full log
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <ul className="space-y-2">
                {flow.learn.recentEntries.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-900">
                          {entry.title}
                        </span>
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200">
                          v{entry.configVersion}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{entry.detail}</p>
                    </div>
                    <time
                      dateTime={entry.timestamp}
                      className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-500 tabular-nums"
                    >
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {formatTimestamp(entry.timestamp)}
                    </time>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Today vs later */}
      <section aria-labelledby="today-vs-later-heading" className="space-y-3">
        <h2
          id="today-vs-later-heading"
          className="text-base font-bold text-slate-900"
        >
          Today vs later
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-teal-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Today</h3>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
                Built · config v{flow.configVersion}
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Defaults to fixed, versioned rules in{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                lib/engine/config.ts
              </code>
              . Optional <strong>ML shadow estimate</strong> on Action Plan shows{" "}
              <strong>P(paying at least half)</strong> using Logistic Regression (
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">
                {ML_MODEL.modelVersion}
              </code>
              ) in TypeScript without changing ranking.
            </p>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              {POINTS_TO_SCORE_RULE}
            </p>
          </div>

          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Later</h3>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-300">
                Planned, not built
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              Replace the Taiwan 2005 proxy with consented outcome data from Indian
              users, and tune <strong>points</strong>, <strong>P(success)</strong>,{" "}
              <strong>urgency</strong>, and <strong>effort</strong> causally — while
              keeping hard cash guardrails deterministic.
            </p>
          </div>
        </div>

        {/* ML Proxy Model Technical Summary */}
        <div className="rounded-2xl border border-sky-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                ML shadow estimate — {ML_MODEL.modelVersion}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600">{ML_PROXY_NOTICE}</p>
              <p className="mt-1 text-xs font-medium text-sky-900">{ML_SHADOW_REASON}</p>
            </div>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-900 ring-1 ring-inset ring-sky-200">
              UCI #350 · CC BY 4.0
            </span>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3.5 py-2.5">Model (client-split test set)</th>
                  <th className="px-3.5 py-2.5 text-right">ROC-AUC</th>
                  <th className="px-3.5 py-2.5 text-right">Brier score</th>
                  <th className="px-3.5 py-2.5">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                <tr>
                  <td className="px-3.5 py-2.5 font-medium text-slate-700">
                    Base rate ({(ML_MODEL.metrics.trainPositiveRate * 100).toFixed(1)}%)
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                    {ML_MODEL.metrics.baseRate.rocAuc.toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                    {ML_MODEL.metrics.baseRate.brier.toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-500">Baseline</td>
                </tr>
                <tr className="bg-sky-50/40">
                  <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                    Logistic Regression
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-sky-900">
                    {ML_MODEL.metrics.logisticRegression.rocAuc.toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-sky-900">
                    {ML_MODEL.metrics.logisticRegression.brier.toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 font-semibold text-sky-800">
                    Served in browser
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 font-medium text-slate-700">LightGBM</td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                    {ML_MODEL.metrics.lightGbm.rocAuc.toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                    {ML_MODEL.metrics.lightGbm.brier.toFixed(4)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-500">Comparison</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            Trained on {ML_MODEL.metrics.trainRows.toLocaleString("en-US")} train /{" "}
            {ML_MODEL.metrics.testRows.toLocaleString("en-US")} test client-month rows
            (zero client overlap). Features: utilisation, recent late months (last 2), and
            previous payment-to-bill ratio (seeded demo assumes 100% paid; sensitivity at
            5% / 25% / 50% / 100% is shown beside the estimate). Excludes sex, age,
            marriage, education, and raw currency amounts. Falls back with no shadow
            estimate when history is missing or the suggested payment is below half the
            balance. Timestamps are pinned to{" "}
            <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">
              Asia/Kolkata
            </code>{" "}
            to avoid server/client timezone mismatches.
          </p>
        </div>
      </section>
    </div>
  );
}
