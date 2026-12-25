import { describe, expect, it } from "vitest";

import {
  ENGINE_CONFIG,
  buildInitialRecommendationLogs,
  buildProgressSummary,
  computeSignals,
  createCustomSnapshot,
  evaluatePlan,
  validateCustomProfile,
} from "./index";
import { AppState } from "./types";

describe("SureScore engine — input edge cases", () => {
  it("handles zero card limit safely without NaN or Infinity", () => {
    const zeroCard = createCustomSnapshot({
      limit: 0,
      balance: 0,
      availableCash: 1000,
      nextDueDate: "2027-01-15",
      nextDueLabel: "15 January",
      autopayEnabled: false,
    });
    const signalsZero = computeSignals(zeroCard);
    expect(signalsZero.utilisationPct).toBe(0);
    expect(Number.isFinite(signalsZero.utilisationPct)).toBe(true);
    expect(signalsZero.amountToReachTarget).toBe(0);

    const zeroLimitWithBalance = createCustomSnapshot({
      limit: 0,
      balance: 500,
      availableCash: 1000,
      nextDueDate: "2027-01-15",
      nextDueLabel: "15 January",
      autopayEnabled: false,
    });
    const signalsBal = computeSignals(zeroLimitWithBalance);
    expect(signalsBal.utilisationPct).toBe(0);
    expect(Number.isFinite(signalsBal.utilisationPct)).toBe(true);
    const plan = evaluatePlan(zeroLimitWithBalance, []);
    expect(plan.ranked.every((a) => Number.isFinite(a.priorityScore))).toBe(true);
  });

  it("handles balance above limit accurately (>100% utilisation)", () => {
    const overLimit = createCustomSnapshot({
      limit: 10000,
      balance: 12500,
      availableCash: 5000,
      nextDueDate: "2027-01-15",
      nextDueLabel: "15 January",
      autopayEnabled: false,
    });
    const signals = computeSignals(overLimit);
    expect(signals.utilisationPct).toBe(125);
    expect(signals.utilisationGapPct).toBe(95);
    expect(signals.amountToReachTarget).toBe(9500); // 12500 - 3000

    const plan = evaluatePlan(overLimit, []);
    // Recommended ₹4,000 fits inside ₹5,000 cash; full ₹12,500 is blocked
    expect(plan.ranked[0].id).toBe("pay-card-a");
    expect(
      plan.rejected.find((r) => r.action.id === "pay-full-card-a")?.ruleId
    ).toBe("exceeds_available_cash");
  });

  it("blocks all payment actions when available cash is zero while keeping autopay", () => {
    const noCash = createCustomSnapshot({
      limit: 10000,
      balance: 6000,
      availableCash: 0,
      nextDueDate: "2027-01-15",
      nextDueLabel: "15 January",
      autopayEnabled: false,
    });
    const plan = evaluatePlan(noCash, []);

    expect(plan.ranked.some((a) => a.paymentAmount !== undefined)).toBe(false);
    expect(plan.ranked).toHaveLength(1);
    expect(plan.ranked[0].id).toBe("setup-autopay");
    expect(plan.rejected.every((r) => r.ruleId === "exceeds_available_cash")).toBe(
      true
    );
  });

  it("validates custom profile inputs and never invents score, history, or duplicates", () => {
    expect(
      validateCustomProfile({
        limit: 0,
        balance: 1000,
        availableCash: 500,
        nextDueDate: "2027-01-15",
        autopayEnabled: false,
      }).valid
    ).toBe(false);

    expect(
      validateCustomProfile({
        limit: 10000,
        balance: -10,
        availableCash: 500,
        nextDueDate: "2027-01-15",
        autopayEnabled: false,
      }).valid
    ).toBe(false);

    expect(
      validateCustomProfile({
        limit: 10000,
        balance: 5000,
        availableCash: -50,
        nextDueDate: "2027-01-15",
        autopayEnabled: false,
      }).valid
    ).toBe(false);

    expect(
      validateCustomProfile({
        limit: 10000,
        balance: 5000,
        availableCash: 1000,
        nextDueDate: "not-a-date",
        autopayEnabled: false,
      }).valid
    ).toBe(false);

    const overLimitCheck = validateCustomProfile({
      limit: "10,000",
      balance: "12,000",
      availableCash: "0",
      nextDueDate: "2027-01-20",
      autopayEnabled: false,
    });
    expect(overLimitCheck.valid).toBe(true);
    expect(overLimitCheck.warnings).toHaveLength(2);
    expect(overLimitCheck.parsed?.nextDueLabel).toBe("20 January");

    const customSnapshot = createCustomSnapshot(overLimitCheck.parsed!);
    expect(customSnapshot.scoreTrend).toEqual([]);
    expect(customSnapshot.paymentHistory).toEqual([]);
    expect(customSnapshot.enquiries).toEqual([]);
    expect(customSnapshot.tradelines).toEqual([]);

    const state: AppState = {
      snapshot: customSnapshot,
      customBaselineSnapshot: customSnapshot,
      profileMode: "custom",
      completedActionIds: [],
      decisionLog: buildInitialRecommendationLogs(
        customSnapshot,
        "2026-12-25T10:00:00Z"
      ),
      aaConsent: {
        connected: false,
        consentId: "USER-ENTERED",
        grantedAt: null,
        purpose: "User-entered numbers",
        fipNames: [],
      },
      configVersion: ENGINE_CONFIG.version,
    };

    const progress = buildProgressSummary(state, customSnapshot);
    expect(progress.chartData).toEqual([]);
    expect(progress.before.utilisationPct).toBe(120);
    expect(progress.now.openDisputes).toBe(0);
    expect(progress.now.activeDuplicates).toBe(0);
    // Only autopay is eligible when cash is 0 and no duplicate exists
    expect(progress.eligibleActionsTotal).toBe(1);

    const plan = evaluatePlan(customSnapshot, []);
    expect(plan.ranked[0].summary).not.toContain("0-month");
  });
});
