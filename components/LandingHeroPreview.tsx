"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";

import { ENGINE_CONFIG, createSeedSnapshot, evaluatePlan } from "@/lib/engine";
import { formatINR, formatScore } from "@/lib/format";

import { UtilisationBar } from "./UtilisationBar";

const PRESETS = [
  { label: "₹0", value: 0 },
  { label: "₹2,500", value: 2500 },
  { label: "₹4,000", value: 4000 },
  { label: "₹4,200", value: 4200 },
  { label: "₹6,000", value: 6000 },
];

/**
 * Interactive product preview shown above the fold in the landing hero.
 * Built directly from real engine functions and the real UtilisationBar component.
 */
export function LandingHeroPreview() {
  const seedSnapshot = useMemo(() => createSeedSnapshot(), []);
  const cardA = seedSnapshot.cards[0];
  const [payment, setPayment] = useState<number>(ENGINE_CONFIG.payCardA.defaultAmount);

  const result = useMemo(
    () =>
      evaluatePlan(
        seedSnapshot,
        [],
        { simulatedCardAPayment: payment },
        ENGINE_CONFIG
      ),
    [seedSnapshot, payment]
  );

  const projectedUtil =
    result.projectedSignals?.utilisationPct ?? result.signals.utilisationPct;
  const projectedBalance = Math.max(0, cardA.balance - payment);
  const paymentRejection = result.rejected.find((r) => r.action.id === "pay-card-a");
  const topAction = result.ranked[0];

  return (
    <div
      className="animate-sure-fade-up animate-sure-delay-1 relative rounded-3xl border border-slate-200/90 bg-white p-5 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.16)] sm:p-6"
      aria-label="Interactive SureScore product preview"
    >
      {/* Window chrome / meta strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-600" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-900">
            Live product preview
          </span>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
          config v{ENGINE_CONFIG.version}
        </span>
      </div>

      {/* Top row: Current score + cash guardrail */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-slate-500">
              Current score
            </span>
            <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-200">
              Illustrative
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {result.signals.currentScoreEstimate}
            </span>
            <span className="text-xs text-slate-500">/ 900</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Wallet className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Available cash
          </span>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
              {formatINR(seedSnapshot.availableCash)}
            </span>
          </div>
          <span className="block text-[10px] text-slate-500">
            Guardrail cap
          </span>
        </div>
      </div>

      {/* Real UtilisationBar updating live */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white p-4">
        <UtilisationBar
          label="Card A utilisation"
          utilisationPct={projectedUtil}
          balance={projectedBalance}
          limit={cardA.limit}
          showDesignNote
        />

        {/* Interactive payment slider inside the preview */}
        <div className="mt-4 border-t border-slate-100 pt-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              htmlFor="hero-payment-slider"
              className="text-xs font-semibold text-slate-700"
            >
              Simulate payment on Card A
            </label>
            <span className="text-lg font-bold text-teal-800 tabular-nums">
              {formatINR(payment)}
            </span>
          </div>

          <input
            id="hero-payment-slider"
            type="range"
            min={0}
            max={cardA.balance}
            step={100}
            value={payment}
            onChange={(e) => setPayment(Number(e.target.value))}
            className="sure-slider mt-2.5 w-full"
          />

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {PRESETS.map((preset) => {
              const active = payment === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setPayment(preset.value)}
                  className={`min-h-[30px] rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition tabular-nums ${
                    active
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Top Action / Guardrail Alert */}
      <div className="mt-4">
        {paymentRejection ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950"
          >
            <ShieldBan
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="font-semibold">
                Guardrail triggered: {paymentRejection.ruleId}
              </p>
              <p className="mt-0.5 text-rose-900/90">{paymentRejection.reason}</p>
            </div>
          </div>
        ) : topAction ? (
          <div className="rounded-2xl border border-teal-200 bg-teal-50/75 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-semibold text-white">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                #1 Top action
              </span>
              <span className="text-xs font-bold text-teal-900 tabular-nums">
                Priority {formatScore(topAction.priorityScore)}
              </span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-900">
              {topAction.title}
            </p>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span className="font-mono">{topAction.formula.expression}</span>
              <span className="inline-flex items-center gap-1 font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Cash-safe
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Preview footer link */}
      <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Seeded demo · Runs in browser</span>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:text-teal-900"
        >
          Open dashboard
          <ArrowRight className="h-3 w-3" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
