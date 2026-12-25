"use client";

import { useMemo, useState } from "react";
import { FlaskConical, Info, RotateCcw } from "lucide-react";

import {
  ENGINE_CONFIG,
  ML_MODEL,
  ML_PROXY_NOTICE,
  ML_SHADOW_REASON,
  computeProbabilityWaterfall,
  evaluatePlan,
} from "@/lib/engine";
import { useSureScore } from "@/lib/store/SureScoreProvider";

const LATE_OPTIONS = [0, 1, 2];
const RATIO_OPTIONS = [
  { ratio: 0.05, label: "5%" },
  { ratio: 0.25, label: "25%" },
  { ratio: 0.5, label: "50%" },
  { ratio: 1.0, label: "100%" },
];

export function ModelLabSection() {
  const { state } = useSureScore();

  // Live ML shadow evaluation derived purely from the current engine state
  const mlEvaluation = useMemo(
    () =>
      evaluatePlan(
        state.snapshot,
        state.completedActionIds,
        { estimationMode: "ml" },
        ENGINE_CONFIG
      ),
    [state.snapshot, state.completedActionIds]
  );

  const paymentAction = mlEvaluation.ranked.find(
    (a) => a.id === "pay-card-a" || a.id === "pay-full-card-a"
  );
  const ml = paymentAction?.formula.mlExplanation;

  const [exploreLate, setExploreLate] = useState<number | null>(null);
  const [exploreRatio, setExploreRatio] = useState<number | null>(null);

  const isExploring = exploreLate !== null || exploreRatio !== null;
  const activeLate = exploreLate ?? ml?.features.recent_late_months ?? 0;
  const activeRatio = exploreRatio ?? ml?.features.prev_pay_to_bill_ratio ?? 1.0;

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
    <section
      id="model-lab"
      aria-labelledby="model-lab-heading"
      className="space-y-4 rounded-2xl border border-sky-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <FlaskConical className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="model-lab-heading"
              className="text-base font-bold text-slate-900"
            >
              Model lab
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">{ML_SHADOW_REASON}</p>
          </div>
        </div>
        <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-900 ring-1 ring-inset ring-sky-200">
          {ML_MODEL.modelVersion} · UCI #350 · CC BY 4.0
        </span>
      </div>

      {/* Mandatory Taiwan 2005 proxy disclaimer */}
      <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-xs text-sky-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
        <p className="font-medium">{ML_PROXY_NOTICE}</p>
      </div>

      {/* Live ML Shadow Estimate + Waterfall + What-if Controls */}
      {ml && ml.usedMl && waterfall ? (
        <div className="space-y-4 rounded-xl border border-sky-200/80 bg-sky-50/40 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-sky-950">
                Shadow estimate: P(paying at least half) ={" "}
                <span className="tabular-nums">
                  {(waterfall.finalProb * 100).toFixed(1)}%
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                For {paymentAction?.title}. Does not alter your Action Plan ranking.
              </p>
            </div>
            {isExploring && (
              <button
                type="button"
                onClick={() => {
                  setExploreLate(null);
                  setExploreRatio(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-sky-800 ring-1 ring-sky-200 transition hover:bg-sky-50"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset to demo assumption
              </button>
            )}
          </div>

          {/* Step-by-step probability waterfall */}
          <div className="rounded-xl border border-sky-200/80 bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                Step-by-step probability path (in percentage points)
              </p>
              <span className="text-[11px] text-slate-500 tabular-nums">
                Dataset average: {(waterfall.datasetMeanRate * 100).toFixed(1)}%
              </span>
            </div>

            <ol className="mt-2.5 space-y-1.5">
              <li className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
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
                    className="flex flex-col gap-1 rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-sky-100 sm:flex-row sm:items-center sm:justify-between"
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

          {/* Interactive what-if controls */}
          <div className="rounded-xl border border-sky-200/80 bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-900">
                Try changing inputs (explores model only — doesn&apos;t change your plan)
              </p>
              {isExploring && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                  Exploring what-if
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-600">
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
                        className={`min-h-[36px] flex-1 rounded-lg border text-xs font-semibold tabular-nums transition ${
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
                        className={`min-h-[36px] rounded-lg border text-xs font-semibold tabular-nums transition ${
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
        </div>
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
          <strong>No shadow estimate for the current state:</strong>{" "}
          {ml?.fallbackMessage ??
            "No eligible payment step remains in this session. Reset the demo to explore the seeded ML shadow estimate."}
        </div>
      )}

      {/* Held-out benchmark table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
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

      <p className="text-xs leading-relaxed text-slate-600">
        Trained on {ML_MODEL.metrics.trainRows.toLocaleString("en-US")} train /{" "}
        {ML_MODEL.metrics.testRows.toLocaleString("en-US")} test client-month rows (zero
        client overlap). Features: utilisation, recent late months (last 2), and
        previous payment-to-bill ratio. Excludes sex, age, marriage, education, and raw
        currency amounts. Timestamps are pinned to{" "}
        <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">
          Asia/Kolkata
        </code>{" "}
        to avoid server/client timezone mismatches.
      </p>
    </section>
  );
}
