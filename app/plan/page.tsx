"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  SlidersHorizontal,
} from "lucide-react";

import { WhyDrawer } from "@/components/WhyDrawer";
import { ActionId, RankedAction } from "@/lib/engine";
import { useSureScore } from "@/lib/store/SureScoreProvider";

function getPlainSentence(action: RankedAction): string {
  if (action.id === "pay-card-a" || action.id === "pay-full-card-a") {
    return "Lowers how much of your card limit you're using without going over your cash limit.";
  }
  if (action.id === "setup-autopay") {
    return "Pays at least the minimum automatically so you don't miss a due date.";
  }
  return "Flags a loan reported twice so it can be reviewed and removed.";
}

export default function ActionPlanPage() {
  const {
    state,
    evaluation,
    isCustomProfile,
    markActionDone,
    setYourNumbersOpen,
  } = useSureScore();
  const { ranked, rejected } = evaluation;

  const [selectedWhyId, setSelectedWhyId] = useState<ActionId | null>(null);
  const [showHeldBack, setShowHeldBack] = useState(false);

  const firstStep = ranked[0];
  const otherSteps = ranked.slice(1);
  const heldBackPayments = rejected.filter(
    (r) => r.ruleId !== "already_completed"
  );

  const selectedIndex = ranked.findIndex((a) => a.id === selectedWhyId);
  const selectedAction = selectedIndex >= 0 ? ranked[selectedIndex] : null;
  const selectedNext =
    selectedIndex >= 0 ? ranked[selectedIndex + 1] : undefined;

  const completedEntries = state.completedActionIds.map((id) => {
    const logItem = state.decisionLog.find(
      (entry) => entry.type === "action_done" && entry.actionId === id
    );
    return { id, logItem };
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Compact heading so the first step & Mark done fit above the fold */}
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        Your next steps
      </h1>

      {firstStep ? (
        <>
          {/* Large "Do this first" card */}
          <section
            aria-labelledby="first-step-heading"
            className="rounded-2xl border border-teal-300 bg-white p-5 shadow-sm sm:p-6"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              Do this first
            </p>
            <h2
              id="first-step-heading"
              className="mt-1.5 text-xl font-bold text-slate-900 sm:text-2xl"
            >
              {firstStep.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {getPlainSentence(firstStep)}
            </p>
            <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {firstStep.timelineLabel}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => markActionDone(firstStep.id)}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 sm:flex-none"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Mark done
              </button>
              <button
                type="button"
                onClick={() => setSelectedWhyId(firstStep.id)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold text-teal-800 transition hover:bg-teal-50"
              >
                Why this?
              </button>
            </div>
          </section>

          {/* Compact rows for the remaining steps */}
          {otherSteps.length > 0 && (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {otherSteps.map((step) => (
                <li
                  key={step.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="min-w-0 space-y-1">
                    <h3 className="text-base font-semibold text-slate-900">
                      {step.title}
                    </h3>
                    <p className="text-sm text-slate-600">
                      {getPlainSentence(step)}
                    </p>
                    <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                      {step.timelineLabel}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedWhyId(step.id)}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-xl px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50"
                    >
                      Why this?
                    </button>
                    <button
                      type="button"
                      onClick={() => markActionDone(step.id)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                    >
                      Mark done
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <CheckCircle2
            className="mx-auto h-7 w-7 text-emerald-700"
            aria-hidden="true"
          />
          <p className="mt-2 text-base font-semibold text-emerald-950">
            All suggested steps are complete
          </p>
          <p className="mt-1 text-xs text-emerald-900/80">
            Any remaining payment is held back below to stay within your cash limit.
          </p>
        </section>
      )}

      {/* One collapsed line for held-back payment */}
      {heldBackPayments.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white">
          <button
            type="button"
            onClick={() => setShowHeldBack((v) => !v)}
            aria-expanded={showHeldBack}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <span>
              {heldBackPayments.length === 1
                ? "1 payment held back — above your available cash"
                : `${heldBackPayments.length} payments held back — above your available cash`}
            </span>
            {showHeldBack ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            )}
          </button>

          {showHeldBack && (
            <ul className="space-y-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-xs text-slate-600">
              {heldBackPayments.map((item) => (
                <li key={`${item.action.id}-${item.ruleId}`}>
                  <strong className="text-slate-900">{item.action.title}:</strong>{" "}
                  {item.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Secondary links below the steps */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm">
        <button
          type="button"
          onClick={() => setYourNumbersOpen(true)}
          className="font-semibold text-teal-800 underline-offset-4 hover:underline"
        >
          {isCustomProfile ? "Edit your numbers" : "Try with your numbers"}
        </button>
        <Link
          href="/simulator"
          className="inline-flex items-center gap-1.5 font-semibold text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Open simulator
        </Link>
      </div>

      {/* Completed steps (minimal) */}
      {completedEntries.length > 0 && (
        <section
          aria-labelledby="completed-steps-heading"
          className="space-y-2 border-t border-slate-200 pt-4"
        >
          <div className="flex items-center justify-between">
            <h2
              id="completed-steps-heading"
              className="text-xs font-semibold uppercase tracking-wide text-slate-500"
            >
              Done ({completedEntries.length})
            </h2>
            <Link
              href="/log"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              View log
            </Link>
          </div>

          <ul className="space-y-1.5">
            {completedEntries.map(({ id, logItem }) => (
              <li
                key={id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-900">
                    {logItem?.title.replace("Marked done: ", "") ?? id}
                  </span>
                </div>
                {id === "dispute-duplicate" && (
                  <span className="text-[11px] font-medium text-amber-900">
                    Filed — points pending
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Side drawer (full-screen on mobile) */}
      <WhyDrawer
        action={selectedAction}
        nextAction={selectedNext}
        onClose={() => setSelectedWhyId(null)}
      />
    </div>
  );
}
