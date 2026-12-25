"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Home,
  Info,
  Mail,
} from "lucide-react";

import { formatINR } from "@/lib/format";
import { buildRepriceRequestDraft, evaluateLoanRate } from "@/lib/loanRate";

export default function LowerLoanRatePage() {
  const [principal, setPrincipal] = useState("3000000");
  const [currentRatePct, setCurrentRatePct] = useState("9");
  const [remainingMonths, setRemainingMonths] = useState("180");
  // User enters their own target rate — never invent market rates.
  const [targetRatePct, setTargetRatePct] = useState("");
  const [switchingFee, setSwitchingFee] = useState("");

  // Request draft controls
  const [lenderName, setLenderName] = useState("");
  const [confirmOnTimePayments, setConfirmOnTimePayments] = useState(false);
  const [draftEdited, setDraftEdited] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [copied, setCopied] = useState(false);

  const hasTargetRate = targetRatePct.trim() !== "";

  const evaluation = useMemo(() => {
    if (!hasTargetRate) return null;
    return evaluateLoanRate({
      principal,
      currentRatePct,
      remainingMonths,
      targetRatePct,
      switchingFee: switchingFee.trim() === "" ? 0 : switchingFee,
    });
  }, [principal, currentRatePct, remainingMonths, targetRatePct, switchingFee, hasTargetRate]);

  const result = evaluation?.valid ? evaluation.result : undefined;

  const generatedDraft = useMemo(() => {
    if (!result) return "";
    return buildRepriceRequestDraft({
      result,
      confirmOnTimePayments,
      lenderName,
    });
  }, [result, confirmOnTimePayments, lenderName]);

  // Keep draft synced with form inputs until the user edits the textarea directly
  useEffect(() => {
    if (!draftEdited) {
      setDraftText(generatedDraft);
    }
  }, [generatedDraft, draftEdited]);

  // Auto-reset copy confirmation
  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(t);
  }, [copied]);

  const handleCopy = async () => {
    if (!draftText) return;
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
    } catch {
      // Fallback for older/restricted clipboard contexts
      const textarea = document.createElement("textarea");
      textarea.value = draftText;
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
        setCopied(true);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  const errors = evaluation?.errors ?? {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            Home loan estimator · Estimates only
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Lower your loan rate
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Type in your home loan numbers and a target rate you want to ask about.
            Better credit can help you ask for a better rate, though a better credit
            score does not guarantee a lower rate.
          </p>
        </div>

        <Link
          href="/dashboard"
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>

      {/* Explicit estimate & non-guarantee notice */}
      <div
        role="note"
        className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs leading-relaxed text-amber-950"
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          <strong>All numbers below are estimates</strong> based on standard
          reducing-balance EMI maths. We do not suggest or invent market rates — type
          in the rate you want to compare. A better credit score does not guarantee a
          lower rate; approval and pricing depend on your lender.
        </p>
      </div>

      {/* Inputs + Results grid */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Form */}
        <section
          aria-labelledby="loan-inputs-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Home className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="loan-inputs-heading"
                className="text-sm font-semibold text-slate-900"
              >
                Your loan details
              </h2>
              <p className="text-xs text-slate-500">
                Stays in this browser — nothing is sent anywhere.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="loan-principal"
                className="block text-xs font-semibold text-slate-700"
              >
                Outstanding home loan (₹)
              </label>
              <input
                id="loan-principal"
                type="number"
                inputMode="numeric"
                min={1}
                step={10000}
                value={principal}
                onChange={(e) => setPrincipal(e.target.value)}
                aria-invalid={Boolean(errors.principal)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              {errors.principal && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.principal}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 items-end gap-3">
              <div>
                <label
                  htmlFor="loan-current-rate"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Current rate (% p.a.)
                </label>
                <input
                  id="loan-current-rate"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={50}
                  step={0.05}
                  value={currentRatePct}
                  onChange={(e) => setCurrentRatePct(e.target.value)}
                  aria-invalid={Boolean(errors.currentRatePct)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
                {errors.currentRatePct && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                    {errors.currentRatePct}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="loan-tenure"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Remaining tenure (months)
                </label>
                <input
                  id="loan-tenure"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={480}
                  step={1}
                  value={remainingMonths}
                  onChange={(e) => setRemainingMonths(e.target.value)}
                  aria-invalid={Boolean(errors.remainingMonths)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
                {errors.remainingMonths && (
                  <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                    {errors.remainingMonths}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="loan-target-rate"
                className="block text-xs font-semibold text-slate-700"
              >
                Target rate (% p.a.)
              </label>
              <input
                id="loan-target-rate"
                type="number"
                inputMode="decimal"
                min={0}
                max={50}
                step={0.05}
                placeholder="Type a rate to compare"
                value={targetRatePct}
                onChange={(e) => setTargetRatePct(e.target.value)}
                aria-invalid={Boolean(errors.targetRatePct)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Enter your own target rate (we don&apos;t fill in market rates).
              </p>
              {errors.targetRatePct && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.targetRatePct}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="loan-switching-fee"
                className="block text-xs font-semibold text-slate-700"
              >
                Switching / conversion fee (₹, optional)
              </label>
              <input
                id="loan-switching-fee"
                type="number"
                inputMode="numeric"
                min={0}
                step={500}
                placeholder="0"
                value={switchingFee}
                onChange={(e) => setSwitchingFee(e.target.value)}
                aria-invalid={Boolean(errors.switchingFee)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              {errors.switchingFee && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-700">
                  {errors.switchingFee}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Results */}
        <section
          aria-labelledby="loan-results-heading"
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <h2
              id="loan-results-heading"
              className="text-sm font-semibold text-slate-900"
            >
              Estimated comparison
            </h2>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 ring-1 ring-inset ring-amber-200">
              Estimate only
            </span>
          </div>

          {!hasTargetRate ? (
            <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
              <Home className="h-7 w-7 text-slate-400" aria-hidden="true" />
              <p className="mt-2.5 text-sm font-semibold text-slate-900">
                Enter a target interest rate to compare
              </p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600">
                We don&apos;t guess market rates. Type the rate you want to check in the
                target rate box to see estimated EMI, interest saved, months saved, and
                net savings after any fee.
              </p>
            </div>
          ) : !result ? (
            <div className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 p-6 text-center text-xs text-rose-900">
              <AlertTriangle className="h-6 w-6 text-rose-700" aria-hidden="true" />
              <p className="mt-2 font-semibold">
                Fix the highlighted input above to see your estimate.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Warnings when target >= current or fee > savings */}
              {result.targetHigherThanCurrent && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-950"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-rose-700"
                    aria-hidden="true"
                  />
                  <span>
                    Your target rate (<strong>{result.targetRatePct}%</strong>) is{" "}
                    <strong>higher</strong> than your current rate (
                    <strong>{result.currentRatePct}%</strong>). This increases your
                    estimated EMI and total interest.
                  </span>
                </div>
              )}

              {result.feeExceedsSavings && !result.targetHigherThanCurrent && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>
                    The switching fee (
                    <strong className="tabular-nums">
                      {formatINR(result.switchingFee)}
                    </strong>
                    ) is larger than the estimated interest savings (
                    <strong className="tabular-nums">
                      {formatINR(Math.max(0, result.grossInterestSaved))}
                    </strong>
                    ), so net savings are negative.
                  </span>
                </div>
              )}

              {/* Scenario 1: Keep tenure the same */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Option A · Keep tenure the same ({result.remainingMonths} months)
                </p>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                    <span className="block text-[11px] text-slate-500">
                      Current EMI (est.)
                    </span>
                    <span className="mt-0.5 block text-lg font-bold text-slate-900 tabular-nums">
                      {formatINR(result.currentEmi)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                    <span className="block text-[11px] text-slate-500">
                      New EMI (est.)
                    </span>
                    <span className="mt-0.5 block text-lg font-bold text-teal-800 tabular-nums">
                      {formatINR(result.newEmi)}
                    </span>
                  </div>
                  <div className="col-span-2 rounded-lg bg-white p-3 ring-1 ring-slate-200/80 sm:col-span-1">
                    <span className="block text-[11px] text-slate-500">
                      Monthly change
                    </span>
                    <span
                      className={`mt-0.5 block text-lg font-bold tabular-nums ${
                        result.monthlyEmiSavings > 0
                          ? "text-emerald-700"
                          : result.monthlyEmiSavings < 0
                            ? "text-rose-700"
                            : "text-slate-900"
                      }`}
                    >
                      {result.monthlyEmiSavings > 0
                        ? `-${formatINR(result.monthlyEmiSavings)}`
                        : result.monthlyEmiSavings < 0
                          ? `+${formatINR(Math.abs(result.monthlyEmiSavings))}`
                          : "₹0"}
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                    <span className="block text-[11px] text-slate-500">
                      {result.grossInterestSaved >= 0
                        ? "Estimated total interest saved"
                        : "Estimated extra interest paid"}
                    </span>
                    <span
                      className={`mt-0.5 block text-xl font-bold tabular-nums ${
                        result.grossInterestSaved > 0
                          ? "text-emerald-700"
                          : result.grossInterestSaved < 0
                            ? "text-rose-700"
                            : "text-slate-900"
                      }`}
                    >
                      {formatINR(Math.abs(result.grossInterestSaved))}
                    </span>
                  </div>

                  <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                    <span className="block text-[11px] text-slate-500">
                      Net savings after {formatINR(result.switchingFee)} fee
                    </span>
                    <span
                      className={`mt-0.5 block text-xl font-bold tabular-nums ${
                        result.netSavings > 0
                          ? "text-teal-800"
                          : result.netSavings < 0
                            ? "text-rose-700"
                            : "text-slate-900"
                      }`}
                    >
                      {result.netSavings < 0 ? "-" : ""}
                      {formatINR(Math.abs(result.netSavings))}
                    </span>
                  </div>
                </div>
              </div>

              {/* Scenario 2: Keep EMI the same */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Option B · Keep EMI the same ({formatINR(result.currentEmi)} / mo)
                </p>

                {result.sameEmiNewMonths === null || result.sameEmiMonthsSaved === null ? (
                  <p className="mt-2 text-xs text-rose-800">
                    At {result.targetRatePct}% p.a., your current EMI of{" "}
                    {formatINR(result.currentEmi)} is not enough to cover the monthly
                    interest, so the loan would not pay off.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                      <span className="block text-[11px] text-slate-500">
                        {result.sameEmiMonthsSaved >= 0
                          ? "Estimated months saved"
                          : "Estimated extra months"}
                      </span>
                      <span
                        className={`mt-0.5 block text-xl font-bold tabular-nums ${
                          result.sameEmiMonthsSaved > 0
                            ? "text-emerald-700"
                            : result.sameEmiMonthsSaved < 0
                              ? "text-rose-700"
                              : "text-slate-900"
                        }`}
                      >
                        {Math.abs(result.sameEmiMonthsSaved)}{" "}
                        {Math.abs(result.sameEmiMonthsSaved) === 1 ? "month" : "months"}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200/80">
                      <span className="block text-[11px] text-slate-500">
                        Estimated new tenure
                      </span>
                      <span className="mt-0.5 block text-xl font-bold text-slate-900 tabular-nums">
                        {result.sameEmiNewMonths} mo
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-slate-500">
                Current total interest: {formatINR(result.currentTotalInterest)} · New
                total interest (same tenure): {formatINR(result.newTotalInterest)}.
                These are estimates only — a better credit score does not guarantee a
                lower rate.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Draft my request */}
      <section
        aria-labelledby="draft-request-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="draft-request-heading"
                className="text-base font-bold text-slate-900"
              >
                Draft my request
              </h2>
              <p className="text-xs text-slate-600">
                Editable email you can copy and send yourself. Copy button only —
                nothing is sent from this app.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!result || !draftText}
            onClick={handleCopy}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy email
              </>
            )}
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="draft-lender-name"
                className="block text-xs font-semibold text-slate-700"
              >
                Lender name (optional)
              </label>
              <input
                id="draft-lender-name"
                type="text"
                placeholder="e.g. Your Bank"
                value={lenderName}
                onChange={(e) => {
                  setLenderName(e.target.value);
                  setDraftEdited(false);
                }}
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <span className="block text-xs font-semibold text-slate-900">
                  I confirm I have paid this loan on time
                </span>
                <span className="block text-[11px] text-slate-500">
                  Only mentions on-time payments if you tick this box.
                </span>
              </div>
              <input
                type="checkbox"
                checked={confirmOnTimePayments}
                onChange={(e) => {
                  setConfirmOnTimePayments(e.target.checked);
                  setDraftEdited(false);
                }}
                className="h-5 w-5 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
            </label>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="draft-email-body"
                className="text-xs font-semibold text-slate-700"
              >
                Editable email draft
              </label>
              {draftEdited && (
                <button
                  type="button"
                  onClick={() => setDraftEdited(false)}
                  className="text-xs font-semibold text-teal-700 hover:underline"
                >
                  Reset draft to loan details
                </button>
              )}
            </div>
            <textarea
              id="draft-email-body"
              rows={15}
              value={
                result
                  ? draftText
                  : "Enter a valid target interest rate above to generate an editable email draft."
              }
              disabled={!result}
              onChange={(e) => {
                setDraftText(e.target.value);
                setDraftEdited(true);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white p-3.5 font-mono text-xs leading-relaxed text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-50 disabled:text-slate-500"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
