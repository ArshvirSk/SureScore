"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";

import {
  RankedAction,
  explainRankComparison,
} from "@/lib/engine";

interface WhyDrawerProps {
  action: RankedAction | null;
  nextAction?: RankedAction;
  onClose: () => void;
}

function getShortReasons(
  action: RankedAction,
  nextAction?: RankedAction
): string[] {
  const reasons: string[] = [];

  if (action.id === "pay-card-a" || action.id === "pay-full-card-a") {
    reasons.push(
      "Brings down how much of your card limit you're using, which helps right away."
    );
    reasons.push("Fits inside the available cash you entered.");
    if (nextAction) {
      reasons.push(
        `Has a bigger modelled impact than ${nextAction.shortTitle.toLowerCase()}.`
      );
    }
    return reasons.slice(0, 3);
  }

  if (action.id === "setup-autopay") {
    reasons.push(
      "Protects your on-time payment record automatically before the due date."
    );
    reasons.push("Quick to turn on compared with paperwork-heavy steps.");
    if (nextAction) {
      reasons.push(
        `Ranks ahead of ${nextAction.shortTitle.toLowerCase()} because it takes much less effort.`
      );
    }
    return reasons.slice(0, 3);
  }

  // dispute-duplicate
  reasons.push("Flags a loan that appears twice so it isn't double-counted.");
  reasons.push("Worth filing, though review takes 30–45 days.");
  reasons.push(
    "Its points stay pending and aren't added to your projection until resolved."
  );
  return reasons.slice(0, 3);
}

export function WhyDrawer({ action, nextAction, onClose }: WhyDrawerProps) {
  const [showMaths, setShowMaths] = useState(false);

  // Reset maths collapse only when opening a different action
  useEffect(() => {
    if (!action?.id) return;
    setShowMaths(false);
  }, [action?.id]);

  // Close drawer on Escape
  useEffect(() => {
    if (!action) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [action, onClose]);

  if (!action) return null;

  const reasons = getShortReasons(action, nextAction);
  const comparison = nextAction
    ? explainRankComparison(action, nextAction)
    : null;
  const isDispute = action.id === "dispute-duplicate";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="why-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
        {/* Drawer header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
              Why this step
            </p>
            <h2
              id="why-drawer-title"
              className="mt-0.5 text-lg font-bold text-slate-900"
            >
              {action.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explanation drawer"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* At most 3 short reasons */}
          <ul className="space-y-3">
            {reasons.map((reason, idx) => (
              <li
                key={reason}
                className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-800"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white tabular-nums">
                  {idx + 1}
                </span>
                <span>{reason}</span>
              </li>
            ))}
          </ul>

          {/* Collapsed "Show the maths" section */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setShowMaths((v) => !v)}
              aria-expanded={showMaths}
              className="flex min-h-[46px] w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold text-slate-900 transition hover:bg-slate-50"
            >
              <span>Show the maths</span>
              {showMaths ? (
                <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
            </button>

            {showMaths && (
              <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 p-4 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  priority = points × P(success) × urgency ÷ effort
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/80">
                    <span className="block text-[11px] text-slate-500">Points</span>
                    <span className="mt-0.5 block text-base font-bold text-slate-900 tabular-nums">
                      {action.formula.points}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white p-2.5 ring-1 ring-slate-200/80">
                    <span className="block text-[11px] text-slate-500">
                      P(success)
                    </span>
                    <span className="mt-0.5 block text-base font-bold text-slate-900 tabular-nums">
                      {action.formula.probabilityOfSuccess.toFixed(1)}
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

                <p className="rounded-lg bg-white px-3 py-2 font-mono text-xs font-semibold text-teal-900 ring-1 ring-teal-200/70">
                  {action.formula.expression}
                </p>

                {comparison && (
                  <p className="rounded-lg bg-white px-3 py-2 text-[11px] text-slate-700 ring-1 ring-slate-200/80">
                    {comparison.headline}
                  </p>
                )}

                <p className="leading-relaxed text-slate-600">
                  <strong className="font-medium text-slate-800">
                    Score impact:
                  </strong>{" "}
                  {isDispute
                    ? `Marks the dispute as filed — its ${action.formula.points} pts stay pending and are left out of your projection until resolved.`
                    : `Adds +${action.appliedScoreDelta} illustrative pts (1-to-1 with its ${action.formula.points} points, capped at 900).`}
                </p>

                <p className="leading-relaxed text-slate-600">
                  <strong className="font-medium text-slate-800">
                    Assumptions:
                  </strong>{" "}
                  {action.formula.assumptionsNote}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            Done reading
          </button>
        </div>
      </div>
    </div>
  );
}
