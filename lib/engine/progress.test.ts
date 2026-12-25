import { describe, expect, it } from "vitest";

import {
  ENGINE_CONFIG,
  applyActionCompletion,
  buildInitialRecommendationLogs,
  buildProgressSummary,
  createSeedSnapshot,
} from "./index";
import { AppState } from "./types";

function makeInitialState(): AppState {
  const snapshot = createSeedSnapshot();
  return {
    snapshot,
    completedActionIds: [],
    decisionLog: buildInitialRecommendationLogs(snapshot, "2026-12-25T10:30:00Z"),
    aaConsent: {
      connected: true,
      consentId: "AA-SIM-2026-9841",
      grantedAt: "2026-12-25T10:28:00Z",
      purpose: "Credit coaching (simulated)",
      fipNames: ["Example Bank Rewards (Demo)", "Horizon Finance (Demo)"],
    },
    configVersion: ENGINE_CONFIG.version,
  };
}

describe("SureScore engine — buildProgressSummary", () => {
  it("reports clean before/now baseline with zero completed actions", () => {
    const state = makeInitialState();
    const progress = buildProgressSummary(state);

    expect(progress.baselineScore).toBe(612);
    expect(progress.projectedScore).toBe(612);
    expect(progress.projectedPointsTotal).toBe(0);
    expect(progress.scoreCap).toBe(900);
    expect(progress.isCappedAtMax).toBe(false);

    expect(progress.before).toEqual({
      utilisationPct: 72,
      autopayEnabled: false,
      openDisputes: 0,
      actionsCompleted: 0,
    });
    expect(progress.now).toEqual({
      utilisationPct: 72,
      autopayEnabled: false,
      openDisputes: 0,
      activeDuplicates: 1,
      actionsCompleted: 0,
    });

    expect(progress.eligibleActionsTotal).toBe(3);
    expect(progress.completionPct).toBe(0);
    expect(progress.timeline).toHaveLength(0);

    // Baseline points untouched, no projected branch yet
    expect(progress.chartData).toHaveLength(6);
    expect(progress.chartData[5]).toMatchObject({
      month: "Dec",
      baseline: 612,
      projected: null,
    });
  });

  it("tracks separate dashed projection using completed action points and counts dispute as filed", () => {
    let state = makeInitialState();
    state = applyActionCompletion(state, "pay-card-a", {
      timestamp: "2026-12-25T11:00:00Z",
    });

    const afterPay = buildProgressSummary(state);
    expect(afterPay.baselineScore).toBe(612); // Baseline never mutates
    expect(afterPay.projectedPointsTotal).toBe(24);
    expect(afterPay.projectedScore).toBe(636);
    expect(afterPay.now.utilisationPct).toBe(32);
    expect(afterPay.now.actionsCompleted).toBe(1);
    expect(afterPay.completionPct).toBe(33);
    expect(afterPay.chartData).toHaveLength(7);
    expect(afterPay.chartData[5]).toMatchObject({
      month: "Dec",
      baseline: 612,
      projected: 612,
    });
    expect(afterPay.chartData[6]).toMatchObject({
      month: "Proj 1",
      baseline: null,
      projected: 636,
    });

    state = applyActionCompletion(state, "setup-autopay", {
      timestamp: "2026-12-25T11:01:00Z",
    });
    state = applyActionCompletion(state, "dispute-duplicate", {
      timestamp: "2026-12-25T11:02:00Z",
    });

    const afterAll = buildProgressSummary(state);
    expect(afterAll.baselineScore).toBe(612);
    // Dispute (30 pts) is pending until resolved, so projection includes only 24 + 12 = 36
    expect(afterAll.projectedPointsTotal).toBe(36);
    expect(afterAll.pendingPointsTotal).toBe(30);
    expect(afterAll.projectedScore).toBe(648);
    expect(afterAll.now.autopayEnabled).toBe(true);
    expect(afterAll.now.openDisputes).toBe(1);
    expect(afterAll.now.activeDuplicates).toBe(0);
    expect(afterAll.now.actionsCompleted).toBe(3);
    expect(afterAll.completionPct).toBe(100);

    // Dispute entry explicitly shows 0 added, 30 pending, and filed not resolved
    const disputeItem = afterAll.timeline.find(
      (item) => item.actionId === "dispute-duplicate"
    );
    expect(disputeItem?.isDisputeFiled).toBe(true);
    expect(disputeItem?.pointsAdded).toBe(0);
    expect(disputeItem?.pendingPoints).toBe(30);
    expect(disputeItem?.detail.toLowerCase()).toContain("pending");
    expect(disputeItem?.detail.toLowerCase()).toContain("not included in projection");
  });

  it("caps projected score strictly at 900", () => {
    const state = makeInitialState();
    state.decisionLog.unshift({
      id: "log-huge-action",
      type: "action_done",
      timestamp: "2026-12-25T11:10:00Z",
      configVersion: "1.0.0",
      actionId: "pay-card-a",
      title: "Marked done: Large illustrative test",
      detail: "Cap test",
      formula: {
        expression: "400 × 1.0 × 1.0 ÷ 1 = 400.0",
        points: 400,
        probabilityOfSuccess: 1,
        urgency: 1,
        effort: 1,
        rawScore: 400,
        priorityScore: 400,
        configVersion: "1.0.0",
        assumptionsNote: "Test",
      },
    });

    const progress = buildProgressSummary(state);
    expect(progress.baselineScore).toBe(612);
    expect(progress.projectedPointsTotal).toBe(400);
    expect(progress.projectedScore).toBe(900);
    expect(progress.isCappedAtMax).toBe(true);
    expect(progress.chartData[progress.chartData.length - 1].projected).toBe(900);
  });

  it("deduplicates repeated action_done entries for the same actionId", () => {
    let state = makeInitialState();
    state = applyActionCompletion(state, "pay-card-a", {
      timestamp: "2026-12-25T11:00:00Z",
    });
    // Simulate a duplicate log entry injected manually
    const clone = {
      ...state.decisionLog[0],
      id: "log-dup-copy",
      timestamp: "2026-12-25T11:05:00Z",
    };
    state = { ...state, decisionLog: [clone, ...state.decisionLog] };

    const progress = buildProgressSummary(state);
    expect(progress.now.actionsCompleted).toBe(1);
    expect(progress.projectedPointsTotal).toBe(24);
    expect(progress.projectedScore).toBe(636);
    expect(progress.timeline).toHaveLength(1);
  });
});
