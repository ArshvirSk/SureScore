import { describe, expect, it } from "vitest";

import {
  ENGINE_CONFIG,
  applyActionCompletion,
  applyGuardrails,
  buildInitialRecommendationLogs,
  computeSignals,
  createSeedSnapshot,
  evaluatePlan,
  generateCandidateActions,
} from "./index";
import { AppState } from "./types";

function makeInitialState(): AppState {
  const snapshot = createSeedSnapshot();
  return {
    snapshot,
    completedActionIds: [],
    decisionLog: buildInitialRecommendationLogs(snapshot, "2026-12-25T10:30:00+05:30"),
    aaConsent: {
      connected: true,
      consentId: "AA-SIM-2026-9841",
      grantedAt: "2026-12-25T10:28:00+05:30",
      purpose: "Credit health coaching & action planning (simulated)",
      fipNames: ["Example Bank (Demo)", "Horizon Finance (Demo)"],
    },
    configVersion: ENGINE_CONFIG.version,
  };
}

describe("SureScore engine — signals", () => {
  it("computes seeded signals accurately", () => {
    const snapshot = createSeedSnapshot();
    const signals = computeSignals(snapshot);

    expect(signals.totalLimit).toBe(10000);
    expect(signals.totalBalance).toBe(7200);
    expect(signals.utilisationPct).toBe(72);
    expect(signals.utilisationTargetPct).toBe(30);
    expect(signals.utilisationGapPct).toBe(42);
    expect(signals.amountToReachTarget).toBe(4200);
    expect(signals.paymentStreakMonths).toBe(9);
    expect(signals.onTimePayments).toBe(11);
    expect(signals.totalPayments).toBe(12);
    expect(signals.enquiriesLast6Months).toBe(2);
    expect(signals.duplicateTradelineCount).toBe(1);
    expect(signals.accountsMissingAutopay).toBe(1);
    expect(signals.currentScoreEstimate).toBe(612);
    expect(signals.nextDueLabel).toBe("5 January");
  });
});

describe("SureScore engine — seed ranking cases", () => {
  it("reproduces all three exact priority formula seed cases", () => {
    const snapshot = createSeedSnapshot();
    const result = evaluatePlan(snapshot, []);

    expect(result.configVersion).toBe("1.0.0");
    expect(result.ranked).toHaveLength(3);

    const [first, second, third] = result.ranked;

    // 1. Pay ₹4,000 on card A: 24 × 0.8 × 1.0 ÷ 2 = 9.6
    expect(first.id).toBe("pay-card-a");
    expect(first.title).toBe("Pay ₹4,000 on Card A");
    expect(first.inputs).toEqual({
      points: 24,
      probabilityOfSuccess: 0.8,
      urgency: 1.0,
      effort: 2,
    });
    expect(first.priorityScore).toBe(9.6);
    expect(first.formula.expression).toBe("24 × 0.8 × 1.0 ÷ 2 = 9.6");

    // 2. Set up autopay: 12 × 0.9 × 1.0 ÷ 1.5 = 7.2
    expect(second.id).toBe("setup-autopay");
    expect(second.inputs).toEqual({
      points: 12,
      probabilityOfSuccess: 0.9,
      urgency: 1.0,
      effort: 1.5,
    });
    expect(second.priorityScore).toBe(7.2);
    expect(second.formula.expression).toBe("12 × 0.9 × 1.0 ÷ 1.5 = 7.2");

    // 3. Dispute duplicate tradeline: 30 × 0.5 × 0.8 ÷ 4 = 3.0
    expect(third.id).toBe("dispute-duplicate");
    expect(third.inputs).toEqual({
      points: 30,
      probabilityOfSuccess: 0.5,
      urgency: 0.8,
      effort: 4,
    });
    expect(third.priorityScore).toBe(3.0);
    expect(third.formula.expression).toBe("30 × 0.5 × 0.8 ÷ 4 = 3.0");
  });
});

describe("SureScore engine — guardrails", () => {
  it("blocks full-balance payoff exceeding available cash on seeded profile", () => {
    const snapshot = createSeedSnapshot();
    const result = evaluatePlan(snapshot, []);

    const fullPayRejection = result.rejected.find(
      (r) => r.action.id === "pay-full-card-a"
    );
    expect(fullPayRejection).toBeDefined();
    expect(fullPayRejection?.ruleId).toBe("exceeds_available_cash");
    expect(fullPayRejection?.reason).toContain("₹7,200");
    expect(fullPayRejection?.reason).toContain("₹5,500");
  });

  it("blocks simulated payment larger than available cash", () => {
    const snapshot = createSeedSnapshot();
    const result = evaluatePlan(snapshot, [], {
      simulatedCardAPayment: 6000,
    });

    expect(result.ranked.some((a) => a.id === "pay-card-a")).toBe(false);
    const rejection = result.rejected.find((r) => r.action.id === "pay-card-a");
    expect(rejection?.ruleId).toBe("exceeds_available_cash");
    // Autopay moves to #1 when payment is blocked by guardrails
    expect(result.ranked[0].id).toBe("setup-autopay");
  });

  it("blocks zero or negative payments and payments exceeding balance", () => {
    const snapshot = createSeedSnapshot();
    const signals = computeSignals(snapshot);

    const zeroCandidates = generateCandidateActions(snapshot, signals, ENGINE_CONFIG, {
      simulatedCardAPayment: 0,
    });
    const zeroResult = applyGuardrails(zeroCandidates, snapshot, []);
    expect(
      zeroResult.rejected.find((r) => r.action.id === "pay-card-a")?.ruleId
    ).toBe("non_positive_payment");

    const overBalanceCandidates = generateCandidateActions(
      snapshot,
      signals,
      ENGINE_CONFIG,
      { simulatedCardAPayment: 9000 }
    );
    const overBalanceResult = applyGuardrails(
      overBalanceCandidates,
      snapshot,
      [],
      20000
    );
    expect(
      overBalanceResult.rejected.find((r) => r.action.id === "pay-card-a")?.ruleId
    ).toBe("exceeds_balance");
  });
});

describe("SureScore engine — what-if simulator re-ranking", () => {
  it("re-ranks dynamically as payment slider drops below autopay and dispute thresholds", () => {
    const snapshot = createSeedSnapshot();

    // At ₹2,500: points = 15 -> 15 * 0.8 * 1.0 / 2 = 6.0 (below autopay 7.2)
    const midResult = evaluatePlan(snapshot, [], {
      simulatedCardAPayment: 2500,
    });
    expect(midResult.ranked[0].id).toBe("setup-autopay");
    expect(midResult.ranked[1].id).toBe("pay-card-a");
    expect(midResult.ranked[1].priorityScore).toBe(6.0);
    expect(midResult.projectedSignals?.utilisationPct).toBe(47);

    // At ₹1,000: points = 6 -> 6 * 0.8 * 1.0 / 2 = 2.4 (below dispute 3.0)
    const lowResult = evaluatePlan(snapshot, [], {
      simulatedCardAPayment: 1000,
    });
    expect(lowResult.ranked[0].id).toBe("setup-autopay");
    expect(lowResult.ranked[1].id).toBe("dispute-duplicate");
    expect(lowResult.ranked[2].id).toBe("pay-card-a");
    expect(lowResult.ranked[2].priorityScore).toBe(2.4);
    expect(lowResult.projectedSignals?.utilisationPct).toBe(62);

    // At ₹4,200: hits exact 30% utilisation target
    const targetResult = evaluatePlan(snapshot, [], {
      simulatedCardAPayment: 4200,
    });
    expect(targetResult.projectedSignals?.utilisationPct).toBe(30);
    expect(targetResult.ranked[0].id).toBe("pay-card-a");
  });
});

describe("SureScore engine — completion & idempotency", () => {
  it("updates signals, logs entry, and re-ranks when marking an action done", () => {
    const initial = makeInitialState();
    const afterPay = applyActionCompletion(initial, "pay-card-a", {
      timestamp: "2026-12-25T11:00:00+05:30",
    });

    expect(afterPay.completedActionIds).toEqual(["pay-card-a"]);
    expect(afterPay.snapshot.cards[0].balance).toBe(3200);
    expect(afterPay.snapshot.availableCash).toBe(1500);

    const newSignals = computeSignals(afterPay.snapshot);
    expect(newSignals.utilisationPct).toBe(32);
    expect(newSignals.currentScoreEstimate).toBe(636); // 612 + 24 (unified 1-to-1 points-to-score rule)

    // Decision log recorded the completion with timestamp & config version
    const newestLog = afterPay.decisionLog[0];
    expect(newestLog.type).toBe("action_done");
    expect(newestLog.actionId).toBe("pay-card-a");
    expect(newestLog.timestamp).toBe("2026-12-25T11:00:00+05:30");
    expect(newestLog.configVersion).toBe("1.0.0");

    // Re-ranking promotes Autopay to #1
    const reranked = evaluatePlan(afterPay.snapshot, afterPay.completedActionIds);
    expect(reranked.ranked[0].id).toBe("setup-autopay");
    expect(reranked.ranked[0].priorityScore).toBe(7.2);
  });

  it("is strictly idempotent: marking the same action done twice has no extra effect", () => {
    const initial = makeInitialState();
    const once = applyActionCompletion(initial, "pay-card-a", {
      timestamp: "2026-12-25T11:00:00+05:30",
    });
    const twice = applyActionCompletion(once, "pay-card-a", {
      timestamp: "2026-12-25T11:05:00+05:30",
    });

    expect(twice).toBe(once);
    expect(twice.snapshot.cards[0].balance).toBe(3200);
    expect(twice.snapshot.availableCash).toBe(1500);
    expect(twice.completedActionIds).toEqual(["pay-card-a"]);
    expect(twice.decisionLog).toHaveLength(once.decisionLog.length);
  });

  it("completes all three actions cleanly in sequence", () => {
    let state = makeInitialState();
    state = applyActionCompletion(state, "pay-card-a", { timestamp: "2026-12-25T11:00:00Z" });
    state = applyActionCompletion(state, "setup-autopay", { timestamp: "2026-12-25T11:01:00Z" });
    state = applyActionCompletion(state, "dispute-duplicate", { timestamp: "2026-12-25T11:02:00Z" });

    expect(state.completedActionIds).toEqual([
      "pay-card-a",
      "setup-autopay",
      "dispute-duplicate",
    ]);
    expect(state.snapshot.cards[0].autopayEnabled).toBe(true);
    expect(
      state.snapshot.tradelines.find((t) => t.id === "tl-loan-1-dup")?.status
    ).toBe("disputed");

    const finalPlan = evaluatePlan(state.snapshot, state.completedActionIds);
    expect(finalPlan.signals.utilisationPct).toBe(32);
    expect(finalPlan.signals.duplicateTradelineCount).toBe(0);
    expect(finalPlan.signals.accountsMissingAutopay).toBe(0);
    // Only full balance payoff remains, blocked by ₹1,500 remaining cash < ₹3,200 balance
    expect(finalPlan.ranked).toHaveLength(0);
    expect(
      finalPlan.rejected.find((r) => r.action.id === "pay-full-card-a")?.ruleId
    ).toBe("exceeds_available_cash");
  });
});
