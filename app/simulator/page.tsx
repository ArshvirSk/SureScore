"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ShieldBan,
  Wallet,
} from "lucide-react";

import { UtilisationBar } from "@/components/UtilisationBar";
import {
  ENGINE_CONFIG,
  computeSimulatorThresholds,
  evaluatePlan,
} from "@/lib/engine";
import { formatINR, formatScore } from "@/lib/format";
import { useSureScore } from "@/lib/store/SureScoreProvider";

export default function SimulatorPage() {
  const { state, evaluation, markActionDone } = useSureScore();
  const cardA = state.snapshot.cards[0];
  const maxBalance = Math.max(0, cardA?.balance ?? 0);
  const payAlreadyDone = state.completedActionIds.includes("pay-card-a");

  const defaultSliderAmount = Math.min(ENGINE_CONFIG.payCardA.defaultAmount, maxBalance);
  const [paymentAmount, setPaymentAmount] = useState<number>(defaultSliderAmount);
  const [cashOverride, setCashOverride] = useState<number>(state.snapshot.availableCash);

  // Keep slider safely bounded if balance changes after marking done/reset
  const effectivePayment = Math.min(paymentAmount, maxBalance);

  const baselineRankMap = useMemo(() => {
    const map = new Map<string, number>();
    evaluation.ranked.forEach((a) => map.set(a.id, a.rank));
    return map;
  }, [evaluation.ranked]);

  const simulated = useMemo(
    () =>
      evaluatePlan(
        state.snapshot,
        state.completedActionIds,
        {
          simulatedCardAPayment: effectivePayment,
          simulatedAvailableCash: cashOverride,
        },
        ENGINE_CONFIG
      ),
    [state.snapshot, state.completedActionIds, effectivePayment, cashOverride]
  );

  const paymentRejection = simulated.rejected.find((r) => r.action.id === "pay-card-a");
  const projectedUtil = simulated.projectedSignals?.utilisationPct ?? evaluation.signals.utilisationPct;
  const projectedBalance = Math.max(0, maxBalance - effectivePayment);

  const thresholds = useMemo(
    () =>
      computeSimulatorThresholds(
        state.snapshot,
        state.completedActionIds,
        effectivePayment,
        ENGINE_CONFIG
      ),
    [state.snapshot, state.completedActionIds, effectivePayment]
  );

  const presets = [
    { label: "₹1,000", value: 1000 },
    { label: "₹2,500", value: 2500 },
    { label: "₹4,000 (seed)", value: 4000 },
    { label: "₹4,200 (30% target)", value: 4200 },
    { label: "₹6,000 (guardrail test)", value: 6000 },
  ].filter((p) => p.value <= maxBalance);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
          What-if Simulator · Live engine re-ranking
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Test a payment before you make it
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Drag the payment slider to see utilisation, your cash limit check, and the
          ranked plan update live.
        </p>
      </div>

      {/* Controls + Utilisation Comparison */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Slider panel */}
        <section
          aria-labelledby="slider-heading"
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label
              id="slider-heading"
              htmlFor="payment-slider"
              className="text-sm font-semibold text-slate-900"
            >
              Simulated payment on {cardA?.name ?? "Card A"}
            </label>
            <span className="text-3xl font-bold text-teal-800 tabular-nums">
              {formatINR(effectivePayment)}
            </span>
          </div>

          <div className="space-y-2">
            <input
              id="payment-slider"
              type="range"
              min={0}
              max={maxBalance || 1000}
              step={100}
              value={effectivePayment}
              disabled={maxBalance === 0}
              onChange={(e) => setPaymentAmount(Number(e.target.value))}
              className="sure-slider w-full disabled:opacity-50"
            />
            <div className="flex justify-between text-xs text-slate-500 tabular-nums">
              <span>₹0</span>
              <span>Balance cap: {formatINR(maxBalance)}</span>
            </div>
          </div>

          {/* Preset pills */}
          {presets.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => {
                const active = effectivePayment === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setPaymentAmount(preset.value)}
                    className={`min-h-[36px] rounded-full px-3 py-1 text-xs font-semibold transition ${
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
          )}

          {/* Available cash guardrail control */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="cash-slider"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <Wallet className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                Available cash limit
              </label>
              <span className="text-sm font-bold text-slate-900 tabular-nums">
                {formatINR(cashOverride)}
              </span>
            </div>
            <input
              id="cash-slider"
              type="range"
              min={1000}
              max={10000}
              step={500}
              value={cashOverride}
              onChange={(e) => setCashOverride(Number(e.target.value))}
              className="sure-slider mt-2.5 w-full"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
              <span>₹1,000</span>
              <button
                type="button"
                onClick={() => setCashOverride(state.snapshot.availableCash)}
                className="font-semibold text-teal-700 hover:underline"
              >
                Reset to current ({formatINR(state.snapshot.availableCash)})
              </button>
              <span>₹10,000</span>
            </div>
          </div>

          {/* Guardrail warning if simulated payment is blocked */}
          {paymentRejection && !payAlreadyDone && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950"
            >
              <ShieldBan
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Above available cash</p>
                <p className="mt-0.5 text-rose-900/90">{paymentRejection.reason}</p>
              </div>
            </div>
          )}

          {/* Apply simulated payment CTA */}
          {!payAlreadyDone &&
            !paymentRejection &&
            effectivePayment > 0 &&
            effectivePayment <= state.snapshot.availableCash && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50/70 p-3.5">
                <p className="text-xs text-teal-950">
                  Apply{" "}
                  <strong className="tabular-nums">
                    {formatINR(effectivePayment)}
                  </strong>{" "}
                  payment directly to your demo profile and log it.
                </p>
                <button
                  type="button"
                  onClick={() => markActionDone("pay-card-a", effectivePayment)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Apply &amp; mark done
                </button>
              </div>
            )}

          {payAlreadyDone && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-emerald-700"
                aria-hidden="true"
              />
              <span>
                <strong>Pay on Card A</strong> is already marked done in this session.
                Click &ldquo;Reset demo&rdquo; in the top bar to replay from 72%.
              </span>
            </div>
          )}
        </section>

        {/* Live Utilisation Preview */}
        <section
          aria-labelledby="util-preview-heading"
          className="flex flex-col justify-between space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="space-y-4">
            <h2
              id="util-preview-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Utilisation impact
            </h2>

            <UtilisationBar
              label="Current"
              utilisationPct={evaluation.signals.utilisationPct}
              balance={evaluation.signals.totalBalance}
              limit={evaluation.signals.totalLimit}
              showDesignNote={false}
            />

            <div className="flex items-center justify-center text-slate-400">
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </div>

            <UtilisationBar
              label="After simulated payment"
              utilisationPct={projectedUtil}
              balance={projectedBalance}
              limit={evaluation.signals.totalLimit}
              showDesignNote={false}
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
            <p className="font-medium text-slate-800">
              Drop:{" "}
              <span className="font-bold text-teal-800 tabular-nums">
                {(evaluation.signals.utilisationPct - projectedUtil).toFixed(1)}%
              </span>{" "}
              points
            </p>
            <p className="mt-1">
              The 30% utilisation target is a product design choice, not a CIBIL rule.
            </p>
          </div>
        </section>
      </div>

      {/* Live Re-ranked Table */}
      <section
        aria-labelledby="sim-ranking-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <h2
            id="sim-ranking-heading"
            className="text-base font-semibold text-slate-900"
          >
            Live ranked action list
          </h2>
          <span className="text-xs text-slate-500">
            Updates automatically as you drag the slider
          </span>
        </div>

        {/* Plain-language threshold explanation */}
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs text-slate-700">
          <p className="font-semibold text-slate-900">Why the order changes</p>
          <p className="mt-1">{thresholds.plainSummary}</p>
          {thresholds.cardBalance > 0 && (
            <p className="mt-1 text-[11px] text-slate-600 tabular-nums">
              ML shadow estimate cutoff: available when simulated payment is at least{" "}
              <strong>{formatINR(thresholds.halfBalanceForMl)}</strong> (half your{" "}
              {formatINR(thresholds.cardBalance)} balance).{" "}
              {effectivePayment >= thresholds.halfBalanceForMl
                ? "Current slider value qualifies."
                : "Current slider value is below half, so ML shadow estimate turns off."}
            </p>
          )}
        </div>

        {simulated.ranked.length > 0 ? (
          <div className="space-y-2.5">
            {simulated.ranked.map((action) => {
              const prevRank = baselineRankMap.get(action.id);
              const movedUp = prevRank !== undefined && action.rank < prevRank;
              const movedDown = prevRank !== undefined && action.rank > prevRank;

              return (
                <div
                  key={action.id}
                  className={`flex flex-col gap-3 rounded-xl border p-4 transition sm:flex-row sm:items-center sm:justify-between ${
                    action.rank === 1
                      ? "border-teal-300 bg-teal-50/40"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold tabular-nums ${
                        action.rank === 1
                          ? "bg-teal-700 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      #{action.rank}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {action.title}
                        </h3>
                        {movedUp && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                            Moved up
                          </span>
                        )}
                        {movedDown && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                            Moved down
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        {action.formula.expression}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <span className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                      Priority
                    </span>
                    <span className="text-xl font-bold text-teal-800 tabular-nums">
                      {formatScore(action.priorityScore)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>No eligible actions under the current simulation settings.</span>
          </div>
        )}
      </section>
    </div>
  );
}
