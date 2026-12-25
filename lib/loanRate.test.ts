import { describe, expect, it } from "vitest";

import {
  buildRepriceRequestDraft,
  calculateMonthlyEmi,
  calculateMonthsForFixedEmi,
  evaluateLoanRate,
} from "./loanRate";

describe("loanRate — EMI mathematics", () => {
  it("computes standard reducing-balance EMI accurately", () => {
    // ₹30,00,000 at 9% p.a. for 180 months: exact EMI ≈ ₹30,428.00
    const emi9 = calculateMonthlyEmi(3_000_000, 9, 180);
    expect(emi9).toBeCloseTo(30428.0, 0);

    // ₹30,00,000 at 8.5% p.a. for 180 months: exact EMI ≈ ₹29,542.19
    const emi85 = calculateMonthlyEmi(3_000_000, 8.5, 180);
    expect(emi85).toBeCloseTo(29542.19, 1);

    // 0% interest divides principal evenly
    expect(calculateMonthlyEmi(120_000, 0, 12)).toBe(10_000);
  });

  it("computes same-tenure interest savings and same-EMI months saved", () => {
    const evalRes = evaluateLoanRate({
      principal: 3_000_000,
      currentRatePct: 9,
      remainingMonths: 180,
      targetRatePct: 8.5,
      switchingFee: 10_000,
    });

    expect(evalRes.valid).toBe(true);
    const r = evalRes.result!;

    expect(r.monthlyEmiSavings).toBeCloseTo(885.81, 0);
    expect(r.grossInterestSaved).toBeCloseTo(r.monthlyEmiSavings * 180, 1);
    expect(r.netSavings).toBeCloseTo(r.grossInterestSaved - 10_000, 1);
    expect(r.feeExceedsSavings).toBe(false);
    expect(r.targetHigherThanCurrent).toBe(false);
    expect(r.targetEqualToCurrent).toBe(false);

    // Keeping current EMI (~₹30,428) at 8.5% finishes ~9 months earlier
    expect(r.sameEmiNewMonths).toBeLessThan(180);
    expect(r.sameEmiMonthsSaved).toBe(180 - r.sameEmiNewMonths!);
    expect(r.sameEmiMonthsSaved).toBeGreaterThanOrEqual(8);
    expect(r.sameEmiMonthsSaved).toBeLessThanOrEqual(11);
    expect(r.sameEmiGrossInterestSaved!).toBeGreaterThan(r.grossInterestSaved);
  });

  it("handles switching fees larger than interest savings", () => {
    const evalRes = evaluateLoanRate({
      principal: 500_000,
      currentRatePct: 9,
      remainingMonths: 60,
      targetRatePct: 8.9,
      switchingFee: 25_000,
    });

    expect(evalRes.valid).toBe(true);
    const r = evalRes.result!;
    expect(r.grossInterestSaved).toBeGreaterThan(0);
    expect(r.grossInterestSaved).toBeLessThan(25_000);
    expect(r.netSavings).toBeLessThan(0);
    expect(r.feeExceedsSavings).toBe(true);
  });

  it("handles target rate higher than or equal to current rate", () => {
    const higher = evaluateLoanRate({
      principal: 2_000_000,
      currentRatePct: 8.5,
      remainingMonths: 120,
      targetRatePct: 9.5,
      switchingFee: 5_000,
    });
    expect(higher.valid).toBe(true);
    expect(higher.result!.targetHigherThanCurrent).toBe(true);
    expect(higher.result!.monthlyEmiSavings).toBeLessThan(0);
    expect(higher.result!.grossInterestSaved).toBeLessThan(0);
    expect(higher.result!.netSavings).toBeLessThan(higher.result!.grossInterestSaved);
    expect(higher.result!.feeExceedsSavings).toBe(true);
    expect(higher.result!.sameEmiMonthsSaved!).toBeLessThan(0);

    const equal = evaluateLoanRate({
      principal: 2_000_000,
      currentRatePct: 8.5,
      remainingMonths: 120,
      targetRatePct: 8.5,
      switchingFee: 0,
    });
    expect(equal.valid).toBe(true);
    expect(equal.result!.targetEqualToCurrent).toBe(true);
    expect(equal.result!.grossInterestSaved).toBeCloseTo(0, 6);
    expect(equal.result!.netSavings).toBeCloseTo(0, 6);
    expect(equal.result!.sameEmiMonthsSaved).toBe(0);
  });

  it("returns null when fixed EMI cannot cover monthly interest at a much higher rate", () => {
    const currentEmi = calculateMonthlyEmi(1_000_000, 8, 120); // ~₹12,133
    // At 20% p.a., first-month interest is ₹16,667 > ₹12,133
    expect(calculateMonthsForFixedEmi(1_000_000, 20, currentEmi)).toBeNull();
  });

  it("rejects invalid inputs cleanly", () => {
    expect(
      evaluateLoanRate({
        principal: 0,
        currentRatePct: 9,
        remainingMonths: 120,
        targetRatePct: 8.5,
      }).errors.principal
    ).toBeDefined();

    expect(
      evaluateLoanRate({
        principal: 1_000_000,
        currentRatePct: -1,
        remainingMonths: 120,
        targetRatePct: 8.5,
      }).errors.currentRatePct
    ).toBeDefined();

    expect(
      evaluateLoanRate({
        principal: 1_000_000,
        currentRatePct: 9,
        remainingMonths: 12.5,
        targetRatePct: 8.5,
      }).errors.remainingMonths
    ).toBeDefined();

    expect(
      evaluateLoanRate({
        principal: 1_000_000,
        currentRatePct: 9,
        remainingMonths: 120,
        targetRatePct: "",
      }).errors.targetRatePct
    ).toBeDefined();

    expect(
      evaluateLoanRate({
        principal: 1_000_000,
        currentRatePct: 9,
        remainingMonths: 120,
        targetRatePct: 8.5,
        switchingFee: -500,
      }).errors.switchingFee
    ).toBeDefined();
  });

  it("mentions on-time payments in email draft ONLY when user confirms them", () => {
    const r = evaluateLoanRate({
      principal: 3_000_000,
      currentRatePct: 9,
      remainingMonths: 180,
      targetRatePct: 8.5,
      switchingFee: 5_000,
    }).result!;

    const withoutConfirm = buildRepriceRequestDraft({
      result: r,
      confirmOnTimePayments: false,
      lenderName: "Example Bank",
    });
    expect(withoutConfirm.toLowerCase()).not.toContain("on-time payments");
    expect(withoutConfirm).toContain("Example Bank");
    expect(withoutConfirm).toContain("8.5% p.a.");

    const withConfirm = buildRepriceRequestDraft({
      result: r,
      confirmOnTimePayments: true,
      lenderName: "Example Bank",
    });
    expect(withConfirm.toLowerCase()).toContain("on-time payments");
  });
});
