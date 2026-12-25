"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import {
  ML_MODEL,
  RankedAction,
  computeProbabilityWaterfall,
  explainRankComparison,
} from "@/lib/engine";
import { formatScore } from "@/lib/format";

interface ActionCardProps {
  action: RankedAction;
  nextAction?: RankedAction;
  onMarkDone: (action: RankedAction) => void;
  defaultExpanded?: boolean;
  isTopAction?: boolean;
}

const CATEGORY_LABELS: Record<RankedAction["category"], string> = {
  utilisation: "Utilisation",
  payment_hygiene: "Payment hygiene",
  bureau_accuracy: "Bureau accuracy",
};

const LATE_OPTIONS = [0, 1, 2];
const RATIO_OPTIONS = [
  { ratio: 0.05, label: "5%" },
  { ratio: 0.25, label: "25%" },
  { ratio: 0.5, label: "50%" },
  { ratio: 1.0, label: "100%" },
];

export function ActionCard({
  action,
  nextAction,
  onMarkDone,
  defaultExpanded = false,
  isTopAction = false,
}: ActionCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const ml = action.formula.mlExplanation;

  // Interactive what-if explorer state for ML shadow estimate (never mutates profile/ranking)
  const [exploreLate, setExploreLate] = useState<number | null>(null);
  const [exploreRatio, setExploreRatio] = useState<number | null>(null);

  const isExploring = exploreLate !== null || exploreRatio !== null;
  const activeLate = exploreLate ?? ml?.features.recent_late_months ?? 0;
  const activeRatio = exploreRatio ?? ml?.features.prev_pay_to_bill_ratio ?? 1.0;

  const comparison = useMemo(
    () => (nextAction ? explainRankComparison(action, nextAction) : null),
    [action, nextAction]
  );

  const waterfall = useMemo(() => {
    if (!ml?.usedMl) return null;
    return computeProbabilityWaterfall(
      {
        utilisation: ml.features.utilisation,
        recent_late_months: activeLate,
        prev_pay_to_bill_ratio: activeRatio,
      },
      ML_MODEL
    );
  }, [ml, activeLate, activeRatio]);

  return (
    <article
      className={`rounded-2xl border bg-white transition ${
        isTopAction
          ? "border-teal-300 shadow-sm ring-1 ring-teal-100"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <div className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          {/* Left content */}
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold tabular-nums ${
                isTopAction
                  ? "bg-teal-700 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
              aria-label={`Rank ${action.rank}`}
            >
              #{action.rank}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {action.title}
                </h3>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                  {CATEGORY_LABELS[action.category]}
                </span>
                {isTopAction && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-inset ring-teal-200">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Top priority
                  </span>
                )}
                {action.formula.estimationMode === "ml" && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                      ml?.usedMl
                        ? "bg-sky-50 text-sky-900 ring-sky-200"
                        : "bg-slate-100 text-slate-600 ring-slate-200"
                    }`}
                  >
                    {ml?.usedMl ? "Has ML shadow estimate" : "Rules only"}
                  </span>
                )}
              </div>

              <p className="text-sm leading-relaxed text-slate-600">
                {action.summary}
              </p>

              {/* Always-visible one-line reason why this beat the next action */}
              {comparison && (
                <p className="text-xs font-medium text-teal-900">
                  Why #{action.rank}: {comparison.headline}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  {action.timelineLabel}
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-emerald-600"
                    aria-hidden="true"
                  />
                  Passed cash &amp; eligibility checks
                </span>
              </div>
            </div>
          </div>

          {/* Right priority & CTA */}
          <div className="flex flex-row items-center justify-between gap-3 border-t border-slate-100 pt-3 sm:shrink-0 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
            <div className="sm:text-right">
              <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-500">
                Priority score
              </span>
              <span className="block text-2xl font-bold leading-tight text-teal-800 tabular-nums">
                {formatScore(action.priorityScore)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onMarkDone(action)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Mark done
            </button>
          </div>
        </div>

        {/* Why this? toggle */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-teal-800 transition hover:bg-teal-50"
          >
            <span>Why this?</span>
            {expanded ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="ml-1 font-mono text-[11px] font-normal text-slate-500">
              {action.formula.expression}
            </span>
          </button>

          {expanded && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/90 p-4 text-xs text-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">
                  Formula: priority = points × P(success) × urgency ÷ effort
                </p>
                <Link
                  href="/how-it-works"
                  className="text-[11px] font-semibold text-teal-700 hover:underline"
                >
                  See rule details
                </Link>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/80">
                  <span className="block text-[11px] text-slate-500">Points</span>
                  <span className="mt-0.5 block text-base font-bold text-slate-900 tabular-nums">
                    {action.formula.points}
                  </span>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/80">
                  <span className="block text-[11px] text-slate-500">P(success)</span>
                  <span className="mt-0.5 block text-base font-bold text-slate-900 tabular-nums">
                    {action.formula.probabilityOfSuccess.toFixed(1)}
                  </span>
                  <span className="block text-[10px] text-slate-500">
                    Used for ranking
                  </span>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/80">
                  <span className="block text-[11px] text-slate-500">Urgency</span>
                  <span className="mt-0.5 block text-base font-bold text-slate-900 tabular-nums">
                    {action.formula.urgency.toFixed(1)}
                  </span>
                </div>
                <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/80">
                  <span className="block text-[11px] text-slate-500">Effort</span>
                  <span className="mt-0.5 block text-base font-bold text-slate-900 tabular-nums">
                    {action.formula.effort}
                  </span>
                </div>
              </div>

              <p className="mt-3 rounded-lg bg-white px-3 py-2 font-mono text-xs font-semibold text-teal-900 ring-1 ring-teal-200/70">
                {action.formula.expression}
              </p>

              {/* Pairwise factor comparison against the next ranked action */}
              {comparison && comparison.bullets.length > 0 && (
                <div className="mt-3 rounded-lg border border-teal-200/80 bg-white p-3">
                  <p className="text-[11px] font-semibold text-teal-950">
                    Why #{action.rank} ranked above #{action.rank + 1} ({comparison.lowerTitle})
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {comparison.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="rounded-md bg-teal-50/70 px-2 py-1 text-[11px] font-medium text-teal-900"
                      >
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="mt-2.5 leading-relaxed text-slate-600">
                <strong className="font-medium text-slate-800">
                  Points-to-score rule:
                </strong>{" "}
                If marked done, this adds{" "}
                <strong className="text-slate-900 tabular-nums">
                  +{action.appliedScoreDelta} illustrative pts
                </strong>{" "}
                (1-to-1 with <code className="font-mono">{action.formula.points}</code>{" "}
                points, capped at 900). <code className="font-mono">P(success)</code>{" "}
                only affects ranking order.
              </p>

              <p className="mt-1.5 leading-relaxed text-slate-600">
                <strong className="font-medium text-slate-800">Assumptions:</strong>{" "}
                {action.formula.assumptionsNote}
              </p>

              {/* ML shadow estimate breakdown + percentage-point waterfall + interactive explorer */}
              {ml && ml.usedMl && waterfall && (
                <div className="mt-3 space-y-3 rounded-xl border border-sky-200 bg-sky-50/70 p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sky-950">
                        Shadow estimate: P(paying at least half) ={" "}
                        <span className="tabular-nums">
                          {(waterfall.finalProb * 100).toFixed(1)}%
                        </span>
                        {isExploring && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                            Exploring what-if
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-[11px] text-sky-900/90">
                        {ml.shadowReason}
                      </p>
                    </div>
                    <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-sky-900 ring-1 ring-sky-200">
                      {ml.modelVersion}
                    </span>
                  </div>

                  {/* Step-by-step probability waterfall in percentage points */}
                  <div className="rounded-lg border border-sky-200/80 bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-slate-900">
                        Step-by-step probability path (in percentage points)
                      </p>
                      <span className="text-[10px] text-slate-500 tabular-nums">
                        Dataset average: {(waterfall.datasetMeanRate * 100).toFixed(1)}%
                      </span>
                    </div>

                    <ol className="mt-2.5 space-y-1.5">
                      <li className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-[11px]">
                        <span className="font-medium text-slate-700">
                          Starting model baseline (intercept)
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {(waterfall.baseInterceptProb * 100).toFixed(1)}%
                        </span>
                      </li>
                      {waterfall.steps.map((step) => {
                        const positive = step.deltaPp > 0.05;
                        const negative = step.deltaPp < -0.05;
                        return (
                          <li
                            key={step.id}
                            className="flex flex-col gap-1 rounded-lg bg-white px-3 py-2 ring-1 ring-sky-100 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <span className="font-semibold text-slate-900">
                                {step.label}
                              </span>
                              <p className="text-[11px] text-slate-600">{step.note}</p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2 text-[11px] tabular-nums">
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono font-semibold ${
                                  positive
                                    ? "bg-emerald-50 text-emerald-800"
                                    : negative
                                      ? "bg-rose-50 text-rose-800"
                                      : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {step.deltaPp >= 0 ? "+" : ""}
                                {step.deltaPp.toFixed(1)} pp
                              </span>
                              <span className="font-mono font-bold text-slate-900">
                                → {(step.toProb * 100).toFixed(1)}%
                              </span>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  {/* Interactive feature explorer (zero retraining, pure local inference) */}
                  <div className="rounded-lg border border-sky-200/80 bg-white p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-slate-900">
                        Try changing inputs (explores model only — doesn&apos;t change your plan)
                      </p>
                      {isExploring && (
                        <button
                          type="button"
                          onClick={() => {
                            setExploreLate(null);
                            setExploreRatio(null);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-800 hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          Reset to demo assumption
                        </button>
                      )}
                    </div>

                    <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
                      {ml.pastPaymentAssumptionNote}
                    </p>

                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Recent late months (last 2)
                        </span>
                        <div className="mt-1.5 flex gap-1.5">
                          {LATE_OPTIONS.map((val) => {
                            const selected = activeLate === val;
                            return (
                              <button
                                key={val}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setExploreLate(val)}
                                className={`min-h-[34px] flex-1 rounded-lg border text-xs font-semibold tabular-nums transition ${
                                  selected
                                    ? "border-sky-600 bg-sky-700 text-white"
                                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                }`}
                              >
                                {val} {val === 1 ? "mo" : "mos"}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          Previous bill paid
                        </span>
                        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                          {RATIO_OPTIONS.map((opt) => {
                            const selected = Math.abs(activeRatio - opt.ratio) < 0.01;
                            return (
                              <button
                                key={opt.ratio}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => setExploreRatio(opt.ratio)}
                                className={`min-h-[34px] rounded-lg border text-xs font-semibold tabular-nums transition ${
                                  selected
                                    ? "border-sky-600 bg-sky-700 text-white"
                                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Sensitivity strip */}
                    {ml.pastPaymentSensitivity.length > 0 && (
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4">
                        {ml.pastPaymentSensitivity.map((pt) => (
                          <div
                            key={pt.ratio}
                            className={`rounded-lg border px-2.5 py-2 text-center ${
                              pt.isCurrent
                                ? "border-sky-500 bg-sky-50 ring-1 ring-sky-200"
                                : "border-slate-200 bg-slate-50/70"
                            }`}
                          >
                            <span className="block text-[10px] font-medium text-slate-600">
                              {pt.label}
                            </span>
                            <span className="mt-0.5 block text-sm font-bold text-slate-900 tabular-nums">
                              {(pt.probability * 100).toFixed(1)}%
                            </span>
                            {pt.isCurrent && (
                              <span className="mt-0.5 block text-[10px] font-semibold text-sky-800">
                                Demo assumption
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="flex items-start gap-1.5 text-[11px] leading-snug text-sky-900">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{ml.labelNotice}</span>
                  </p>
                </div>
              )}

              {ml && !ml.usedMl && ml.fallbackMessage && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-950">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>
                    <strong>No shadow estimate:</strong> {ml.fallbackMessage}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
