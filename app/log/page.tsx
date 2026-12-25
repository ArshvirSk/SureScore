"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { DecisionLogType } from "@/lib/engine";
import { formatScore, formatTimestamp } from "@/lib/format";
import { useSureScore } from "@/lib/store/SureScoreProvider";

type FilterKey = "all" | "action_done" | "recommendation" | "system";

const TYPE_META: Record<
  DecisionLogType,
  { label: string; badgeClass: string; icon: typeof Sparkles }
> = {
  recommendation: {
    label: "Recommendation",
    badgeClass: "bg-teal-50 text-teal-800 ring-teal-200",
    icon: Sparkles,
  },
  action_done: {
    label: "Marked done",
    badgeClass: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    icon: CheckCircle2,
  },
  action_ignored_duplicate: {
    label: "Duplicate ignored",
    badgeClass: "bg-slate-100 text-slate-700 ring-slate-200",
    icon: CheckCircle2,
  },
  aa_consent_granted: {
    label: "AA consent (sim)",
    badgeClass: "bg-sky-50 text-sky-800 ring-sky-200",
    icon: ShieldCheck,
  },
  aa_consent_revoked: {
    label: "AA paused (sim)",
    badgeClass: "bg-amber-50 text-amber-900 ring-amber-200",
    icon: ShieldCheck,
  },
  demo_reset: {
    label: "Demo reset",
    badgeClass: "bg-slate-100 text-slate-700 ring-slate-200",
    icon: RotateCcw,
  },
};

export default function DecisionLogPage() {
  const { state } = useSureScore();
  const [filter, setFilter] = useState<FilterKey>("all");

  const entries = state.decisionLog.filter((entry) => {
    if (filter === "all") return true;
    if (filter === "action_done") return entry.type === "action_done";
    if (filter === "recommendation") return entry.type === "recommendation";
    return (
      entry.type === "aa_consent_granted" ||
      entry.type === "aa_consent_revoked" ||
      entry.type === "demo_reset"
    );
  });

  const counts = {
    all: state.decisionLog.length,
    action_done: state.decisionLog.filter((e) => e.type === "action_done").length,
    recommendation: state.decisionLog.filter((e) => e.type === "recommendation")
      .length,
    system: state.decisionLog.filter(
      (e) =>
        e.type === "aa_consent_granted" ||
        e.type === "aa_consent_revoked" ||
        e.type === "demo_reset"
    ).length,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            History · Saved in this browser
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Decision log
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Every recommendation, completed step, and simulated bank link change is
            recorded here with its time and details.{" "}
            <Link href="/how-it-works" className="font-semibold text-teal-700 hover:underline">
              See technical details
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Filters */}
      <div
        role="tablist"
        aria-label="Filter decision log entries"
        className="flex flex-wrap gap-2"
      >
        {[
          { key: "all" as const, label: `All (${counts.all})` },
          { key: "action_done" as const, label: `Marked done (${counts.action_done})` },
          {
            key: "recommendation" as const,
            label: `Recommendations (${counts.recommendation})`,
          },
          { key: "system" as const, label: `Consent & system (${counts.system})` },
        ].map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.key)}
              className={`min-h-[38px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-teal-700 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Entries */}
      {entries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <ClipboardList
            className="mx-auto h-8 w-8 text-slate-300"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-slate-700">
            No log entries match this filter yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Mark an action done from the Dashboard or Action Plan to record it here.
          </p>
        </div>
      ) : (
        <ol className="space-y-3">
          {entries.map((entry) => {
            const meta = TYPE_META[entry.type];
            const Icon = meta.icon;
            return (
              <li
                key={entry.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${meta.badgeClass}`}
                      >
                        <Icon className="h-3 w-3" aria-hidden="true" />
                        {meta.label}
                      </span>
                      {entry.estimationMode && (
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                            entry.estimationMode === "ml"
                              ? "bg-sky-50 text-sky-900 ring-sky-200"
                              : "bg-slate-100 text-slate-700 ring-slate-200"
                          }`}
                        >
                          Mode: {entry.estimationMode === "ml" ? "ML" : "Rules"}
                        </span>
                      )}
                      {entry.modelVersion && (
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                          {entry.modelVersion}
                        </span>
                      )}
                      {entry.priorityScore !== undefined && (
                        <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800 tabular-nums">
                          Priority {formatScore(entry.priorityScore)}
                        </span>
                      )}
                    </div>

                    <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
                      {entry.title}
                    </h2>
                    <p className="text-xs leading-relaxed text-slate-600 sm:text-[13px]">
                      {entry.detail}
                    </p>

                    {entry.formula && (
                      <p className="inline-block rounded-lg bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700 ring-1 ring-slate-200/80">
                        {entry.formula.expression}
                      </p>
                    )}

                    {entry.beforeSignals && entry.afterSignals && (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-900 tabular-nums">
                          Utilisation: {entry.beforeSignals.utilisationPct}% →{" "}
                          {entry.afterSignals.utilisationPct}%
                        </span>
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-medium text-emerald-900 tabular-nums">
                          Score (illustrative):{" "}
                          {entry.beforeSignals.currentScoreEstimate} →{" "}
                          {entry.afterSignals.currentScoreEstimate}
                        </span>
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 tabular-nums">
                          Cash: ₹{entry.beforeSignals.availableCash.toLocaleString("en-IN")}{" "}
                          → ₹{entry.afterSignals.availableCash.toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}
                  </div>

                  <time
                    dateTime={entry.timestamp}
                    className="shrink-0 text-xs font-medium text-slate-500 tabular-nums sm:text-right"
                  >
                    {formatTimestamp(entry.timestamp)}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
