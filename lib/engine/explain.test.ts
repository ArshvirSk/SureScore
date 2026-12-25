import { describe, expect, it } from "vitest";

import {
  ML_MODEL,
  computeProbabilityWaterfall,
  computeSimulatorThresholds,
  createSeedSnapshot,
  evaluatePlan,
  explainRankComparison,
} from "./index";

describe("SureScore explainability helpers", () => {
  it("explains why #1 beats #2 and #2 beats #3 on the seeded profile", () => {
    const plan = evaluatePlan(createSeedSnapshot(), []);
    const [first, second, third] = plan.ranked;

    const cmp12 = explainRankComparison(first, second);
    expect(cmp12.margin).toBe(2.4);
    expect(cmp12.headline).toContain("Set up autopay");
    expect(cmp12.headline).toContain("24 vs 12");
    expect(cmp12.bullets.length).toBeGreaterThanOrEqual(2);

    const cmp23 = explainRankComparison(second, third);
    expect(cmp23.margin).toBe(4.2);
    expect(cmp23.headline).toContain("Dispute duplicate");
  });

  it("builds an exact sequential ML probability waterfall matching scikit-learn output", () => {
    const wf = computeProbabilityWaterfall(
      {
        utilisation: 0.72,
        recent_late_months: 0,
        prev_pay_to_bill_ratio: 1.0,
      },
      ML_MODEL
    );

    expect(wf.steps).toHaveLength(3);
    expect(wf.finalProb).toBeCloseTo(
      ML_MODEL.parityVectors[0].expected_probability,
      10
    );
    expect(wf.steps[0].fromProb).toBeCloseTo(wf.baseInterceptProb, 10);
    expect(wf.steps[2].toProb).toBeCloseTo(wf.finalProb, 10);
    expect(wf.steps[1].toProb).toBeGreaterThan(wf.steps[0].toProb);
    expect(wf.steps[2].toProb).toBeGreaterThan(wf.steps[1].toProb);
    // Percentage-point deltas move cleanly upward on clean history + 100% prior pay
    expect(wf.steps[2].deltaPp).toBeGreaterThan(10);
  });

  it("computes exact simulator flip thresholds for Autopay and Dispute", () => {
    const snapshot = createSeedSnapshot();
    const summary = computeSimulatorThresholds(snapshot, [], 4000);

    expect(summary.cardBalance).toBe(7200);
    expect(summary.halfBalanceForMl).toBe(3600);
    expect(summary.payUnitSlope).toBeCloseTo(2.4, 5); // 6 * 0.8 * 1.0 / 2

    const autopay = summary.comparisons.find((c) => c.targetId === "setup-autopay");
    const dispute = summary.comparisons.find((c) => c.targetId === "dispute-duplicate");
    // 7.2 / 2.4 * 1000 = ₹3,000; 3.0 / 2.4 * 1000 = ₹1,250 -> rounded up to ₹1,300
    expect(autopay?.payAmountToBeat).toBe(3000);
    expect(autopay?.isCurrentlyAbove).toBe(true);
    expect(dispute?.payAmountToBeat).toBe(1300);
    expect(dispute?.isCurrentlyAbove).toBe(true);
  });
});
