"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileWarning,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

import { ActionId, ProgressSummary } from "@/lib/engine";
import { formatINR, formatTimestamp } from "@/lib/format";

interface ProgressSectionProps {
  progress: ProgressSummary;
  pulseKey: number;
  lastCompletedActionId: ActionId | null;
  showScoreProjection?: boolean;
  showDisputes?: boolean;
}

export function ProgressSection({
  progress,
  pulseKey,
  lastCompletedActionId,
  showScoreProjection = true,
  showDisputes = true,
}: ProgressSectionProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleItem = (id: string) => {
    setExpandedId((current) => (current === id ? null : id));
  };

  // Until an action is done, shrink progress to a clean one-line prompt.
  if (progress.now.actionsCompleted === 0) {
    return (
      <section
        aria-label="Your progress"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-3 text-xs text-slate-600"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-slate-900">Your progress:</strong>{" "}
            0 of {progress.eligibleActionsTotal} done — mark an action done above to
            track your changes{showScoreProjection ? " and see the projection" : ""}.
          </span>
        </div>
      </section>
    );
  }

  return (
    <section
      key={pulseKey > 0 ? `progress-pulse-${pulseKey}` : "progress-active"}
      aria-labelledby="your-progress-heading"
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 ${
        pulseKey > 0 ? "animate-sure-pop border-teal-300" : ""
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2
              id="your-progress-heading"
              className="text-base font-bold text-slate-900"
            >
              Your progress
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">
            Before vs now across this session.
            {showScoreProjection && (
              <>
                {" "}Baseline stays fixed at{" "}
                <strong className="tabular-nums text-slate-900">
                  {progress.baselineScore}
                </strong>
                .
              </>
            )}
          </p>
        </div>

        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-inset ring-teal-200 tabular-nums">
          {progress.now.actionsCompleted} of {progress.eligibleActionsTotal} done (
          {progress.completionPct}%)
        </span>
      </div>

      {/* Before vs Now cards */}
      <div
        className={`mt-4 grid grid-cols-2 gap-3 ${
          showDisputes ? "lg:grid-cols-4" : "lg:grid-cols-3"
        }`}
      >
        {/* Utilisation */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Utilisation</p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span className="text-xs font-medium text-slate-400 line-through">
              {progress.before.utilisationPct}%
            </span>
            <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span className="text-base font-bold text-slate-900 sm:text-lg">
              {progress.now.utilisationPct}%
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {progress.now.utilisationPct < progress.before.utilisationPct
              ? `${(progress.before.utilisationPct - progress.now.utilisationPct).toFixed(1)}% pts lower`
              : "Unchanged from start"}
          </p>
        </div>

        {/* Autopay */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Autopay</p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5">
            <span className="text-xs font-medium text-slate-400">
              {progress.before.autopayEnabled ? "On" : "Off"}
            </span>
            <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span
              className={`inline-flex items-center gap-1 text-base font-bold sm:text-lg ${
                progress.now.autopayEnabled ? "text-emerald-700" : "text-slate-900"
              }`}
            >
              {progress.now.autopayEnabled && (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              {progress.now.autopayEnabled ? "On" : "Off"}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {progress.now.autopayEnabled ? "Automatic payments on" : "Not turned on yet"}
          </p>
        </div>

        {/* Open disputes (demo only — counts as filed, NOT resolved) */}
        {showDisputes && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Open disputes</p>
            <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
              <span className="text-xs font-medium text-slate-400">
                {progress.before.openDisputes} filed
              </span>
              <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
              <span
                className={`inline-flex items-center gap-1 text-base font-bold sm:text-lg ${
                  progress.now.openDisputes > 0 ? "text-sky-800" : "text-slate-900"
                }`}
              >
                {progress.now.openDisputes > 0 && (
                  <FileWarning className="h-4 w-4" aria-hidden="true" />
                )}
                {progress.now.openDisputes} filed
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {progress.now.openDisputes > 0
                ? "Filed — not resolved yet"
                : `${progress.now.activeDuplicates} duplicate flagged`}
            </p>
          </div>
        )}

        {/* Actions completed */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Actions completed</p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span className="text-xs font-medium text-slate-400">
              0/{progress.eligibleActionsTotal}
            </span>
            <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
            <span className="text-base font-bold text-teal-800 sm:text-lg">
              {progress.now.actionsCompleted}/{progress.eligibleActionsTotal}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
            {showScoreProjection && progress.projectedPointsTotal > 0
              ? `+${progress.projectedPointsTotal} pts projected`
              : "Tracked below"}
            {showScoreProjection && progress.pendingPointsTotal > 0
              ? ` · ${progress.pendingPointsTotal} pending`
              : ""}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-700">Plan completion</span>
          <span className="font-semibold text-teal-800 tabular-nums">
            {progress.now.actionsCompleted} of {progress.eligibleActionsTotal} actions
          </span>
        </div>
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80"
          role="progressbar"
          aria-label="Actions completed out of eligible actions"
          aria-valuenow={progress.now.actionsCompleted}
          aria-valuemin={0}
          aria-valuemax={progress.eligibleActionsTotal}
        >
          <div
            className="h-full rounded-full bg-teal-600 transition-all duration-500"
            style={{ width: `${progress.completionPct}%` }}
          />
        </div>
      </div>

      {/* Timeline of completed actions */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Completed actions
        </h3>

        <ol className="mt-2.5 space-y-2">
          {progress.timeline.map((item) => {
            const isOpen = expandedId === item.id;
            const isJustCompleted =
              pulseKey > 0 && item.actionId === lastCompletedActionId;

            return (
              <li
                key={item.id}
                className={`overflow-hidden rounded-xl border transition ${
                  isJustCompleted
                    ? "border-teal-400 bg-teal-50/60"
                    : "border-slate-200 bg-white"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(item.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition hover:bg-slate-50/80"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-slate-900">
                          {item.title}
                        </span>
                        {item.isDisputeFiled && (
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-inset ring-sky-200">
                            Filed (not resolved)
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatTimestamp(item.timestamp)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {showScoreProjection && (
                      item.isDisputeFiled ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-200 tabular-nums">
                          +{item.pendingPoints} pts pending
                        </span>
                      ) : (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 tabular-nums">
                          +{item.pointsAdded} pts
                        </span>
                      )
                    )}
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-2 border-t border-slate-100 bg-slate-50/80 px-3.5 py-3 text-xs text-slate-700">
                    <p className="font-medium text-slate-800">{item.detail}</p>

                    {item.beforeSignals && item.afterSignals && (
                      <div className="flex flex-wrap gap-2 text-[11px]">
                        <span className="rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200 tabular-nums">
                          Utilisation: {item.beforeSignals.utilisationPct}% →{" "}
                          <strong>{item.afterSignals.utilisationPct}%</strong>
                        </span>
                        <span className="rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200">
                          Autopay: {item.beforeSignals.autopayEnabled ? "On" : "Off"} →{" "}
                          <strong>{item.afterSignals.autopayEnabled ? "On" : "Off"}</strong>
                        </span>
                        <span className="rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200 tabular-nums">
                          Cash: {formatINR(item.beforeSignals.availableCash)} →{" "}
                          <strong>{formatINR(item.afterSignals.availableCash)}</strong>
                        </span>
                        {item.isDisputeFiled && (
                          <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-medium text-sky-900 ring-1 ring-sky-200">
                            Status: Dispute filed (waiting on bureau review)
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      {item.expression && (
                        <span className="font-mono">{item.expression}</span>
                      )}
                      {showScoreProjection && (
                        <span className="tabular-nums">
                          {item.isDisputeFiled ? (
                            <>
                              Status:{" "}
                              <strong className="text-amber-900">
                                +{item.pendingPoints} pts pending (excluded from projection)
                              </strong>
                            </>
                          ) : (
                            <>
                              Projected score:{" "}
                              <strong className="text-sky-800">
                                {item.projectedScoreAfter}
                              </strong>{" "}
                              (cap {progress.scoreCap})
                            </>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
