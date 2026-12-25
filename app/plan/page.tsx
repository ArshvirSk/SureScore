"use client";

import Link from "next/link";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Info,
  ShieldBan,
  SlidersHorizontal,
} from "lucide-react";

import { ActionCard } from "@/components/ActionCard";
import { ML_MODEL, ML_PROXY_NOTICE } from "@/lib/engine";
import { formatINR } from "@/lib/format";
import { useSureScore } from "@/lib/store/SureScoreProvider";

export default function ActionPlanPage() {
  const {
    state,
    evaluation,
    rulesEvaluation,
    estimationMode,
    setEstimationMode,
    isCustomProfile,
    markActionDone,
    setYourNumbersOpen,
  } = useSureScore();
  const { ranked, rejected } = evaluation;

  const ruleRankById = new Map(
    rulesEvaluation.ranked.map((action) => [action.id, action.rank])
  );
  const rankingChangedInMl =
    estimationMode === "ml" &&
    ranked.some((action) => ruleRankById.get(action.id) !== action.rank);
  const paymentMlInfo = ranked.find(
    (a) => a.id === "pay-card-a" || a.id === "pay-full-card-a"
  )?.formula.mlExplanation;

  // Separate guardrail-blocked unsafe/ineligible items from already-completed items
  const guardrailBlocked = rejected.filter((r) => r.ruleId !== "already_completed");
  const alreadyCompletedCount = rejected.filter(
    (r) => r.ruleId === "already_completed"
  ).length;
  const completedEntries = state.completedActionIds.map((id) => {
    const logItem = state.decisionLog.find(
      (entry) => entry.type === "action_done" && entry.actionId === id
    );
    return { id, logItem };
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Action Plan · Ranked by impact and effort
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Your ranked steps
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Every step is scored with{" "}
            <span className="font-mono text-xs font-semibold text-slate-800">
              points × P(success) × urgency ÷ effort
            </span>
            . Click <strong>&ldquo;Why this?&rdquo;</strong> on any card to see the numbers
            behind it.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setYourNumbersOpen(true)}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            {isCustomProfile ? "Edit your numbers" : "Try with your numbers"}
          </button>
          <Link
            href="/simulator"
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-4 w-4 text-teal-700" aria-hidden="true" />
            Open simulator
          </Link>
        </div>
      </div>

      {/* Rules / ML toggle bar */}
      <section
        aria-label="Probability estimate mode"
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              How should we estimate payment likelihood, P(success)?
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              {estimationMode === "rules"
                ? "Rules mode is the default. Fixed estimates keep rankings steady and easy to follow."
                : `ML mode updates only the payment step using Logistic Regression (${ML_MODEL.modelVersion}). Autopay and dispute stay rule-based.`}
            </p>
          </div>

          <div
            role="group"
            aria-label="Switch between Rules and ML estimate"
            className="inline-flex shrink-0 rounded-xl border border-slate-200 bg-slate-100 p-1"
          >
            <button
              type="button"
              aria-pressed={estimationMode === "rules"}
              onClick={() => setEstimationMode("rules")}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                estimationMode === "rules"
                  ? "bg-white text-teal-800 shadow-xs ring-1 ring-slate-200"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Rules
            </button>
            <button
              type="button"
              aria-pressed={estimationMode === "ml"}
              onClick={() => setEstimationMode("ml")}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
                estimationMode === "ml"
                  ? "bg-sky-700 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ML
            </button>
          </div>
        </div>

        {estimationMode === "ml" && (
          <div className="space-y-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/80 px-3.5 py-2.5 text-sky-950">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">{ML_PROXY_NOTICE}</p>
                {!isCustomProfile && (
                  <p className="text-[11px] text-sky-900/90">
                    Demo profile uses <strong>labelled seeded payment history</strong>{" "}
                    (12 months mock data) so you can see the estimate in action.
                  </p>
                )}
              </div>
            </div>

            {rankingChangedInMl && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 font-medium text-amber-950">
                Ranking changed compared to Rules mode because the historical model
                estimates a lower likelihood of paying at least half the balance.
              </p>
            )}

            {paymentMlInfo && !paymentMlInfo.usedMl && paymentMlInfo.fallbackMessage && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-amber-950">
                <strong>Fell back to rules:</strong> {paymentMlInfo.fallbackMessage}
              </p>
            )}
          </div>
        )}
      </section>

      {/* 4-step pipeline strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {[
          {
            step: "1",
            label: "Checks",
            value:
              state.snapshot.paymentHistory.length > 0
                ? `${evaluation.signals.utilisationPct}% util · ${evaluation.signals.paymentStreakMonths}m streak`
                : `${evaluation.signals.utilisationPct}% utilisation`,
          },
          { step: "2", label: "Ideas", value: `${evaluation.candidates.length} checked` },
          { step: "3", label: "Filtered", value: alreadyCompletedCount > 0 ? `${guardrailBlocked.length} held back · ${alreadyCompletedCount} done` : `${guardrailBlocked.length} held back` },
          { step: "4", label: "Ranked", value: `${ranked.length} ready` },
        ].map((item) => (
          <div
            key={item.step}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-3"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-50 text-[11px] font-bold text-teal-800 ring-1 ring-teal-200">
                {item.step}
              </span>
              <span className="text-xs font-semibold text-slate-700">
                {item.label}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-500 tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Ranked eligible actions */}
      <section aria-labelledby="ranked-actions-heading" className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2
            id="ranked-actions-heading"
            className="text-base font-semibold text-slate-900"
          >
            Recommended actions ({ranked.length})
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Available cash: {formatINR(state.snapshot.availableCash)}
          </span>
        </div>

        {ranked.length > 0 ? (
          <div className="space-y-3.5">
            {ranked.map((action, index) => (
              <ActionCard
                key={`${estimationMode}-${action.id}`}
                action={action}
                isTopAction={index === 0}
                defaultExpanded={
                  index === 0 || (estimationMode === "ml" && Boolean(action.formula.mlExplanation))
                }
                baselineRuleRank={
                  estimationMode === "ml" ? ruleRankById.get(action.id) : undefined
                }
                onMarkDone={(a) => markActionDone(a.id)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
            <CheckCircle2
              className="mx-auto h-7 w-7 text-emerald-700"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-emerald-950">
              All eligible actions are complete!
            </p>
            <p className="mt-1 text-xs text-emerald-900/80">
              Remaining actions are paused by safety guardrails below.
            </p>
          </div>
        )}
      </section>

      {/* Guardrail-blocked actions */}
      {guardrailBlocked.length > 0 && (
        <section
          aria-labelledby="guardrail-heading"
          className="rounded-2xl border border-rose-200 bg-rose-50/60 p-4 sm:p-5"
        >
          <div className="flex items-center gap-2">
            <ShieldBan className="h-5 w-5 text-rose-700" aria-hidden="true" />
            <h2
              id="guardrail-heading"
              className="text-sm font-semibold text-rose-950"
            >
              Held back for your cash limit ({guardrailBlocked.length})
            </h2>
          </div>
          <p className="mt-1 text-xs text-rose-900/80">
            The engine never suggests paying more than the available cash you enter.
          </p>

          <ul className="mt-3 space-y-2">
            {guardrailBlocked.map((item) => (
              <li
                key={`${item.action.id}-${item.ruleId}`}
                className="flex flex-col gap-1 rounded-xl border border-rose-200/80 bg-white px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {item.action.title}
                  </p>
                  <p className="mt-0.5 text-slate-600">{item.reason}</p>
                </div>
                <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                  Over cash limit
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Completed actions */}
      {completedEntries.length > 0 && (
        <section
          aria-labelledby="completed-heading"
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="completed-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Completed in this session ({completedEntries.length})
            </h2>
            <Link
              href="/log"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
            >
              Inspect in Decision Log
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <ul className="mt-3 space-y-2">
            {completedEntries.map(({ id, logItem }) => (
              <li
                key={id}
                className="flex flex-col gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {logItem?.title.replace("Marked done: ", "") ?? id}
                    </p>
                    {logItem?.detail && (
                      <p className="text-xs text-slate-600">{logItem.detail}</p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => markActionDone(id)}
                  className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                >
                  Already done
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
