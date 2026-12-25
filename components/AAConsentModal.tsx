"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";

import { formatTimestamp } from "@/lib/format";
import { useSureScore } from "@/lib/store/SureScoreProvider";

const AVAILABLE_FIPS = [
  {
    id: "fip-card-a",
    name: "Example Bank Rewards (Demo)",
    accounts: "Card A (•••• 4821) · Limit ₹10,000",
  },
  {
    id: "fip-loan",
    name: "Horizon Finance (Demo)",
    accounts: "Personal Loan (PL-XXXX-9034) · Bureau summary",
  },
];

export function AAConsentModal() {
  const { state, isConsentOpen, setConsentOpen, grantAAConsent, revokeAAConsent } =
    useSureScore();
  const [step, setStep] = useState<"review" | "otp">("review");
  const [selectedFips, setSelectedFips] = useState<string[]>(
    AVAILABLE_FIPS.map((f) => f.name)
  );
  const [otp, setOtp] = useState("123456");

  useEffect(() => {
    if (!isConsentOpen) return;
    setStep("review");
    setOtp("123456");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConsentOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isConsentOpen, setConsentOpen]);

  if (!isConsentOpen) return null;

  const toggleFip = (name: string) => {
    setSelectedFips((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleConfirmConsent = () => {
    grantAAConsent(selectedFips);
    setConsentOpen(false);
  };

  const { aaConsent } = state;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="aa-consent-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setConsentOpen(false);
      }}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-slate-200 bg-white shadow-xl sm:rounded-2xl">
        {/* Header */}
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="aa-consent-title"
                className="text-base font-semibold text-slate-900"
              >
                Account Aggregator Consent
              </h2>
              <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-inset ring-sky-200">
                Simulated flow — no real bank or API connection
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConsentOpen(false)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close Account Aggregator consent modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-5 text-sm text-slate-700">
          {aaConsent.connected ? (
            <>
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-950">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-semibold">Simulated consent active</p>
                  <p className="text-xs text-emerald-900/90">
                    Consent ID:{" "}
                    <span className="font-mono font-medium">
                      {aaConsent.consentId}
                    </span>
                  </p>
                  {aaConsent.grantedAt && (
                    <p className="text-xs text-emerald-900/80">
                      Granted: {formatTimestamp(aaConsent.grantedAt)}
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Linked mock Financial Information Providers (FIPs)
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {aaConsent.fipNames.map((name) => (
                    <li
                      key={name}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs font-medium text-slate-800 ring-1 ring-slate-200/80"
                    >
                      <span>{name}</span>
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700">
                        Mock synced
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                <div>
                  <dt className="text-slate-500">Purpose</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    Credit coaching &amp; plan ranking
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Access type</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    Read-only (no debit permission)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Validity</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    90 days (demo mock)
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Data storage</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    Browser localStorage only
                  </dd>
                </div>
              </dl>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => revokeAAConsent()}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Pause &amp; re-run consent flow
                </button>
                <button
                  type="button"
                  onClick={() => setConsentOpen(false)}
                  className="min-h-[44px] rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  Done
                </button>
              </div>
            </>
          ) : step === "review" ? (
            <>
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <p>
                  This screen mocks an RBI-style Account Aggregator consent
                  artefact for interview demo purposes. No real PAN, OTP, or
                  bank data is transmitted.
                </p>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Select mock accounts to share
                </legend>
                {AVAILABLE_FIPS.map((fip) => {
                  const checked = selectedFips.includes(fip.name);
                  return (
                    <label
                      key={fip.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                        checked
                          ? "border-teal-600 bg-teal-50/50"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleFip(fip.name)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          {fip.name}
                        </p>
                        <p className="text-xs text-slate-600">{fip.accounts}</p>
                      </div>
                    </label>
                  );
                })}
              </fieldset>

              <div className="rounded-xl bg-slate-50 p-3.5 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">What SureScore reads</p>
                <p className="mt-1">
                  Card balance &amp; limit, 12-month repayment history, recent
                  hard enquiries, and tradeline summary. Read-only access; you
                  can revoke anytime.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setConsentOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={selectedFips.length === 0}
                  onClick={() => setStep("otp")}
                  className="min-h-[44px] rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  Continue to simulated OTP
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                <Lock className="mx-auto h-6 w-6 text-teal-700" aria-hidden="true" />
                <p className="text-sm font-semibold text-slate-900">
                  Simulated AA Verification
                </p>
                <p className="text-xs text-slate-600">
                  Demo OTP is pre-filled below. No SMS is sent.
                </p>
              </div>

              <div>
                <label
                  htmlFor="sim-aa-otp"
                  className="block text-xs font-semibold text-slate-700"
                >
                  One-time passcode (simulated)
                </label>
                <input
                  id="sim-aa-otp"
                  type="text"
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  maxLength={6}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center font-mono text-lg tracking-[0.4em] text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setStep("review")}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleConfirmConsent}
                  className="min-h-[44px] rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  Approve consent (simulated)
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
