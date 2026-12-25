import { describe, expect, it } from "vitest";

import {
  ML_MODEL,
  ML_PROXY_NOTICE,
  applyActionCompletion,
  buildInitialRecommendationLogs,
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

  it("applies ML only to the payment action; autopay and dispute stay rule-based", () => {
    const snapshot = createSeedSnapshot();
    const mlPlan = evaluatePlan(snapshot, [], { estimationMode: "ml" });

    expect(mlPlan.estimationMode).toBe("ml");
    expect(mlPlan.modelVersion).toBe("ml-logreg-1.0.0");

    const pay = mlPlan.ranked.find((a) => a.id === "pay-card-a")!;
    const autopay = mlPlan.ranked.find((a) => a.id === "setup-autopay")!;
    const dispute = mlPlan.ranked.find((a) => a.id === "dispute-duplicate")!;

    expect(pay.formula.mlExplanation?.usedMl).toBe(true);
    expect(pay.formula.mlExplanation?.labelNotice).toBe(ML_PROXY_NOTICE);
    expect(pay.formula.mlExplanation?.contributions).toHaveLength(3);
    expect(pay.inputs.probabilityOfSuccess).toBeCloseTo(
      ML_MODEL.parityVectors[0].expected_probability,
      4
    );

    // Ranking flips honestly on real Taiwan 2005 proxy model:
    // Autopay (7.2) > Dispute (3.0) > Pay ₹4,000 (~2.55)
    expect(mlPlan.ranked.map((a) => a.id)).toEqual([
      "setup-autopay",
      "dispute-duplicate",
      "pay-card-a",
    ]);

    // Autopay and dispute stay strictly rule-based
    expect(autopay.inputs.probabilityOfSuccess).toBe(0.9);
    expect(autopay.priorityScore).toBe(7.2);
    expect(autopay.formula.mlExplanation).toBeUndefined();
    expect(dispute.inputs.probabilityOfSuccess).toBe(0.5);
    expect(dispute.priorityScore).toBe(3.0);
    expect(dispute.formula.mlExplanation).toBeUndefined();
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
