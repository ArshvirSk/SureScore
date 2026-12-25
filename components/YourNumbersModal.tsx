"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Calculator, X } from "lucide-react";

import { validateCustomProfile } from "@/lib/engine";
import { useSureScore } from "@/lib/store/SureScoreProvider";

export function YourNumbersModal() {
  const {
    state,
    isCustomProfile,
    isYourNumbersOpen,
    setYourNumbersOpen,
    applyCustomProfile,
    backToDemoProfile,
  } = useSureScore();

  const [limit, setLimit] = useState("10000");
  const [balance, setBalance] = useState("7200");
  const [availableCash, setAvailableCash] = useState("5500");
  const [nextDueDate, setNextDueDate] = useState("2027-01-05");
  const [autopayEnabled, setAutopayEnabled] = useState(false);
  const [errors, setErrors] = useState<{
    limit?: string;
    balance?: string;
    availableCash?: string;
    nextDueDate?: string;
  }>({});

  useEffect(() => {
    if (!isYourNumbersOpen) return;
    const card = state.snapshot.cards[0];
    if (isCustomProfile && card) {
      setLimit(String(card.limit));
      setBalance(String(card.balance));
      setAvailableCash(String(state.snapshot.availableCash));
      setNextDueDate(card.nextDueDate || "2027-01-05");
      setAutopayEnabled(Boolean(card.autopayEnabled));
    } else {
      setLimit("10000");
      setBalance("7200");
      setAvailableCash("5500");
      setNextDueDate("2027-01-05");
      setAutopayEnabled(false);
    }
    setErrors({});

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setYourNumbersOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isYourNumbersOpen, isCustomProfile, state.snapshot, setYourNumbersOpen]);

  if (!isYourNumbersOpen) return null;

  const liveCheck = validateCustomProfile({
    limit,
    balance,
    availableCash,
    nextDueDate,
    autopayEnabled,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateCustomProfile({
      limit,
      balance,
      availableCash,
      nextDueDate,
      autopayEnabled,
    });
    if (!check.valid || !check.parsed) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    applyCustomProfile(check.parsed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="your-numbers-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setYourNumbersOpen(false);
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        {/* Header */}
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Calculator className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="your-numbers-title"
                className="text-base font-semibold text-slate-900"
              >
                Try with your numbers
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Stays in this browser only. We won&apos;t invent a score, history, or
                duplicate entry.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setYourNumbersOpen(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close Try with your numbers form"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4 px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="custom-limit"
                className="block text-xs font-semibold text-slate-700"
              >
                Card limit (₹)
              </label>
              <input
                id="custom-limit"
                type="number"
                inputMode="numeric"
                min={1}
                step={100}
                value={limit}
                onChange={(e) => {
                  setLimit(e.target.value);
                  if (errors.limit) setErrors((prev) => ({ ...prev, limit: undefined }));
                }}
                aria-invalid={Boolean(errors.limit)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              {errors.limit && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.limit}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="custom-balance"
                className="block text-xs font-semibold text-slate-700"
              >
                Current balance (₹)
              </label>
              <input
                id="custom-balance"
                type="number"
                inputMode="numeric"
                min={0}
                step={100}
                value={balance}
                onChange={(e) => {
                  setBalance(e.target.value);
                  if (errors.balance)
                    setErrors((prev) => ({ ...prev, balance: undefined }));
                }}
                aria-invalid={Boolean(errors.balance)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              {errors.balance && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.balance}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="custom-cash"
                className="block text-xs font-semibold text-slate-700"
              >
                Available cash (₹)
              </label>
              <input
                id="custom-cash"
                type="number"
                inputMode="numeric"
                min={0}
                step={100}
                value={availableCash}
                onChange={(e) => {
                  setAvailableCash(e.target.value);
                  if (errors.availableCash)
                    setErrors((prev) => ({ ...prev, availableCash: undefined }));
                }}
                aria-invalid={Boolean(errors.availableCash)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                We never suggest paying more than this amount.
              </p>
              {errors.availableCash && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.availableCash}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="custom-due"
                className="block text-xs font-semibold text-slate-700"
              >
                Next due date
              </label>
              <input
                id="custom-due"
                type="date"
                value={nextDueDate}
                onChange={(e) => {
                  setNextDueDate(e.target.value);
                  if (errors.nextDueDate)
                    setErrors((prev) => ({ ...prev, nextDueDate: undefined }));
                }}
                aria-invalid={Boolean(errors.nextDueDate)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              {errors.nextDueDate && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.nextDueDate}
                </p>
              )}
            </div>
          </div>

          {/* Autopay toggle */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div>
              <span className="block text-sm font-medium text-slate-900">
                Autopay is turned on
              </span>
              <span className="block text-xs text-slate-500">
                Turn off if you pay this card manually each month.
              </span>
            </div>
            <input
              type="checkbox"
              checked={autopayEnabled}
              onChange={(e) => setAutopayEnabled(e.target.checked)}
              className="h-5 w-5 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
          </label>

          {/* Helpful live warnings (non-blocking) */}
          {liveCheck.warnings.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              {liveCheck.warnings.map((warning) => (
                <p key={warning} className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>{warning}</span>
                </p>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-between">
            {isCustomProfile ? (
              <button
                type="button"
                onClick={() => {
                  backToDemoProfile();
                  setYourNumbersOpen(false);
                }}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Back to demo profile
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setYourNumbersOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
            >
              Show my ranked plan
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
