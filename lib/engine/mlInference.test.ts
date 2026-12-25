import { describe, expect, it } from "vitest";

import {
  ML_MODEL,
  ML_PROXY_NOTICE,
  ML_SHADOW_REASON,
  applyActionCompletion,
  buildInitialRecommendationLogs,
  buildProgressSummary,
  computePastPaymentSensitivity,
  createCustomSnapshot,
  createSeedSnapshot,
  evaluatePlan,
  predictPaymentProbability,
} from "./index";
import { AppState } from "./types";

describe("SureScore ML inference — Python/TypeScript parity", () => {
  it("matches scikit-learn predictions across every exported parity vector", () => {
    expect(ML_MODEL.modelVersion).toBe("ml-logreg-1.0.0");
    expect(ML_MODEL.parityVectors.length).toBeGreaterThanOrEqual(6);

    for (const vec of ML_MODEL.parityVectors) {
      const result = predictPaymentProbability(vec.features, ML_MODEL);
      expect(Math.abs(result.probability - vec.expected_probability)).toBeLessThan(
        1e-10
      );
      expect(result.contributions).toHaveLength(3);
      // Verify intercept + sum(contributions) === logit
      const sumContrib = result.contributions.reduce(
        (acc, c) => acc + c.logOddsContribution,
        0
      );
      expect(Math.abs(result.intercept + sumContrib - result.logit)).toBeLessThan(
        1e-10
      );
    }
  });
});

describe("SureScore ML mode — scope, ranking, and fallbacks", () => {
  it("keeps rule-based mode as default with exact seed scores", () => {
    const snapshot = createSeedSnapshot();
    const defaultPlan = evaluatePlan(snapshot, []);

    expect(defaultPlan.estimationMode).toBe("rules");
    expect(defaultPlan.modelVersion).toBeUndefined();
    expect(defaultPlan.ranked.map((a) => [a.id, a.priorityScore])).toEqual([
      ["pay-card-a", 9.6],
      ["setup-autopay", 7.2],
      ["dispute-duplicate", 3.0],
    ]);
  });

  it("runs ML strictly as a shadow estimate without changing ranking or rule scores", () => {
    const snapshot = createSeedSnapshot();
    const rulesPlan = evaluatePlan(snapshot, [], { estimationMode: "rules" });
    const mlPlan = evaluatePlan(snapshot, [], { estimationMode: "ml" });

    expect(mlPlan.estimationMode).toBe("ml");
    expect(mlPlan.modelVersion).toBe("ml-logreg-1.0.0");

    // Ranking and rule-based priority scores MUST stay identical
    expect(mlPlan.ranked.map((a) => [a.id, a.priorityScore])).toEqual(
      rulesPlan.ranked.map((a) => [a.id, a.priorityScore])
    );

    const pay = mlPlan.ranked.find((a) => a.id === "pay-card-a")!;
    const autopay = mlPlan.ranked.find((a) => a.id === "setup-autopay")!;
    const dispute = mlPlan.ranked.find((a) => a.id === "dispute-duplicate")!;

    expect(pay.inputs.probabilityOfSuccess).toBe(0.8);
    expect(pay.priorityScore).toBe(9.6);
    expect(pay.formula.mlExplanation?.usedMl).toBe(true);
    expect(pay.formula.mlExplanation?.shadowOnly).toBe(true);
    expect(pay.formula.mlExplanation?.shadowReason).toBe(ML_SHADOW_REASON);
    expect(pay.formula.mlExplanation?.labelNotice).toBe(ML_PROXY_NOTICE);
    expect(pay.formula.mlExplanation?.contributions).toHaveLength(3);
    expect(pay.formula.mlExplanation?.probability).toBeCloseTo(
      ML_MODEL.parityVectors[0].expected_probability,
      10
    );

    // Past-payment sensitivity computed live across 5%, 25%, 50%, 100%
    const sensitivity = pay.formula.mlExplanation?.pastPaymentSensitivity ?? [];
    expect(sensitivity.map((s) => s.ratio)).toEqual([0.05, 0.25, 0.5, 1.0]);
    expect(sensitivity.find((s) => s.ratio === 1.0)?.isCurrent).toBe(true);
    expect(sensitivity[0].probability).toBeLessThan(sensitivity[3].probability);
    // Double-check live helper matches parity vector for 5%
    const manualLow = computePastPaymentSensitivity({
      utilisation: 0.72,
      recent_late_months: 0,
      prev_pay_to_bill_ratio: 0.05,
    });
    expect(manualLow[0].probability).toBeCloseTo(
      ML_MODEL.parityVectors[1].expected_probability,
      10
    );

    // Autopay and dispute have no ML shadow explanation
    expect(autopay.inputs.probabilityOfSuccess).toBe(0.9);
    expect(autopay.priorityScore).toBe(7.2);
    expect(autopay.formula.mlExplanation).toBeUndefined();
    expect(dispute.inputs.probabilityOfSuccess).toBe(0.5);
    expect(dispute.priorityScore).toBe(3.0);
    expect(dispute.formula.mlExplanation).toBeUndefined();
  });

  it("uses one unified 1-to-1 points-to-score rule across completion delta and projection", () => {
    const snapshot = createSeedSnapshot();
    const initial: AppState = {
      snapshot,
      completedActionIds: [],
      decisionLog: buildInitialRecommendationLogs(snapshot, "2026-12-25T10:00:00+05:30"),
      aaConsent: {
        connected: true,
        consentId: "AA-SIM-TEST",
        grantedAt: "2026-12-25T10:00:00+05:30",
        purpose: "Demo",
        fipNames: [],
      },
      configVersion: "1.0.0",
    };

    const afterPay = applyActionCompletion(initial, "pay-card-a", {
      timestamp: "2026-12-25T10:01:00+05:30",
    });
    const progress1 = buildProgressSummary(afterPay);
    expect(afterPay.snapshot.scoreTrend.at(-1)?.score).toBe(progress1.projectedScore);
    expect(progress1.projectedScore).toBe(636); // 612 + 24

    const afterAutopay = applyActionCompletion(afterPay, "setup-autopay", {
      timestamp: "2026-12-25T10:02:00+05:30",
    });
    const progress2 = buildProgressSummary(afterAutopay);
    expect(afterAutopay.snapshot.scoreTrend.at(-1)?.score).toBe(progress2.projectedScore);
    expect(progress2.projectedScore).toBe(648); // 636 + 12

    const afterDispute = applyActionCompletion(afterAutopay, "dispute-duplicate", {
      timestamp: "2026-12-25T10:03:00+05:30",
    });
    const progress3 = buildProgressSummary(afterDispute);
    // Dispute is only filed, so 30 pts remain pending and out of score/projection
    expect(afterDispute.snapshot.scoreTrend.at(-1)?.score).toBe(648);
    expect(progress3.projectedScore).toBe(648);
    expect(progress3.pendingPointsTotal).toBe(30);
  });

  it("falls back to rules when suggested payment is below half the balance", () => {
    const snapshot = createSeedSnapshot(); // balance ₹7,200 -> half is ₹3,600
    const mlLowPay = evaluatePlan(snapshot, [], {
      estimationMode: "ml",
      simulatedCardAPayment: 3000,
    });

    const pay = mlLowPay.ranked.find((a) => a.id === "pay-card-a")!;
    expect(pay.formula.mlExplanation?.usedMl).toBe(false);
    expect(pay.formula.mlExplanation?.fallbackReason).toBe(
      "payment_below_half_balance"
    );
    expect(pay.inputs.probabilityOfSuccess).toBe(0.8);
    expect(pay.priorityScore).toBe(7.2); // 18 * 0.8 * 1.0 / 2
  });

  it("falls back to rules for custom users without payment history", () => {
    const customSnapshot = createCustomSnapshot({
      limit: 10000,
      balance: 7200,
      availableCash: 5500,
      nextDueDate: "2027-01-15",
      nextDueLabel: "15 January",
      autopayEnabled: false,
    });

    const mlCustom = evaluatePlan(customSnapshot, [], { estimationMode: "ml" });
    const pay = mlCustom.ranked.find((a) => a.id === "pay-card-a")!;

    expect(pay.formula.mlExplanation?.usedMl).toBe(false);
    expect(pay.formula.mlExplanation?.fallbackReason).toBe(
      "missing_payment_history"
    );
    expect(pay.inputs.probabilityOfSuccess).toBe(0.8);
    expect(pay.priorityScore).toBe(9.6);
  });

  it("logs estimationMode and modelVersion on every decision", () => {
    const snapshot = createSeedSnapshot();
    const initialLogs = buildInitialRecommendationLogs(
      snapshot,
      "2026-12-25T10:00:00Z",
      undefined,
      "ml"
    );
    expect(initialLogs.every((l) => l.estimationMode === "ml")).toBe(true);
    expect(initialLogs.every((l) => l.modelVersion === "ml-logreg-1.0.0")).toBe(
      true
    );

    const state: AppState = {
      snapshot,
      completedActionIds: [],
      decisionLog: initialLogs,
      aaConsent: {
        connected: true,
        consentId: "AA-SIM-TEST",
        grantedAt: "2026-12-25T10:00:00Z",
        purpose: "Demo",
        fipNames: [],
      },
      configVersion: "1.0.0",
      estimationMode: "ml",
    };

    const next = applyActionCompletion(state, "pay-card-a", {
      timestamp: "2026-12-25T10:05:00Z",
      estimationMode: "ml",
    });
    expect(next.decisionLog[0].estimationMode).toBe("ml");
    expect(next.decisionLog[0].modelVersion).toBe("ml-logreg-1.0.0");
  });
});
