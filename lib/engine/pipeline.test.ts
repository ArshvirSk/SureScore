import { describe, expect, it } from "vitest";

import {
  ENGINE_CONFIG,
  applyActionCompletion,
  buildInitialRecommendationLogs,
  buildModelFlow,
  createSeedSnapshot,
  evaluatePlan,
} from "./index";
import { AppState } from "./types";

function makeState(): AppState {
  const snapshot = createSeedSnapshot();
  return {
    snapshot,
    completedActionIds: [],
    decisionLog: buildInitialRecommendationLogs(snapshot, "2026-12-25T10:30:00+05:30"),
    aaConsent: {
      connected: true,
      consentId: "AA-SIM-2026-9841",
      grantedAt: "2026-12-25T10:28:00+05:30",
      purpose: "Credit coaching (simulated)",
      fipNames: ["Example Bank Rewards (Demo)", "Horizon Finance (Demo)"],
    },
    configVersion: ENGINE_CONFIG.version,
  };
}

describe("SureScore engine — buildModelFlow", () => {
  it("builds all 6 stages accurately from seeded state without hard-coding", () => {
    const state = makeState();
    const evaluation = evaluatePlan(state.snapshot, state.completedActionIds);
    const flow = buildModelFlow(state, evaluation);

    expect(flow.configVersion).toBe("1.0.0");
    expect(flow.steps.map((s) => s.id)).toEqual([
      "connect",
      "diagnose",
      "guardrails",
      "prioritize",
      "act",
      "learn",
    ]);

    // Connect
    expect(flow.connect.simulated).toBe(true);
    expect(flow.connect.limit).toBe(10000);
    expect(flow.connect.balance).toBe(7200);
    expect(flow.connect.availableCash).toBe(5500);
    expect(flow.connect.nextDueLabel).toBe("5 January");
    expect(flow.connect.enquiriesLast6Months).toBe(2);
    expect(flow.connect.autopayEnabled).toBe(false);
    expect(flow.connect.totalTradelines).toBe(3);
    expect(flow.connect.activeDuplicateTradelines).toBe(1);

    // Diagnose
    expect(flow.diagnose.utilisationPct).toBe(72);
    expect(flow.diagnose.paymentStreakMonths).toBe(9);
    expect(flow.diagnose.enquiriesLast6Months).toBe(2);

    // Guardrails: 3 passed, 1 rejected (pay-full-card-a)
    expect(flow.guardrailAudit).toHaveLength(4);
    expect(flow.guardrailAudit.filter((g) => g.status === "passed")).toHaveLength(3);
    const rejectedFull = flow.guardrailAudit.find(
      (g) => g.action.id === "pay-full-card-a"
    );
    expect(rejectedFull?.status).toBe("rejected");
    expect(rejectedFull?.ruleId).toBe("exceeds_available_cash");

    // Prioritize matches exact seed scores
    expect(flow.prioritize.map((a) => a.priorityScore)).toEqual([9.6, 7.2, 3.0]);

    // Act points to current top action
    expect(flow.act.topAction?.id).toBe("pay-card-a");
    expect(flow.act.completedCount).toBe(0);

    // Learn shows initial recommendations
    expect(flow.learn.totalEntries).toBe(3);
    expect(flow.learn.recentEntries).toHaveLength(3);
  });

  it("updates every stage live after marking the top action done", () => {
    const initial = makeState();
    const afterPay = applyActionCompletion(initial, "pay-card-a", {
      timestamp: "2026-12-25T11:00:00+05:30",
    });
    const evaluation = evaluatePlan(afterPay.snapshot, afterPay.completedActionIds);
    const flow = buildModelFlow(afterPay, evaluation);

    // Connect reflects reduced balance & cash
    expect(flow.connect.balance).toBe(3200);
    expect(flow.connect.availableCash).toBe(1500);

    // Diagnose reflects updated utilisation
    expect(flow.diagnose.utilisationPct).toBe(32);

    // Guardrails marks pay-card-a as already_completed and full pay as exceeds_available_cash
    expect(
      flow.guardrailAudit.find((g) => g.action.id === "pay-card-a")?.ruleId
    ).toBe("already_completed");
    expect(
      flow.guardrailAudit.find((g) => g.action.id === "pay-full-card-a")?.ruleId
    ).toBe("exceeds_available_cash");

    // Prioritize promotes autopay
    expect(flow.prioritize.map((a) => a.id)).toEqual([
      "setup-autopay",
      "dispute-duplicate",
    ]);

    // Act promotes autopay as top action
    expect(flow.act.topAction?.id).toBe("setup-autopay");
    expect(flow.act.completedCount).toBe(1);

    // Learn surfaces the new action_done entry first
    expect(flow.learn.totalEntries).toBe(4);
    expect(flow.learn.recentEntries[0].type).toBe("action_done");
    expect(flow.learn.recentEntries[0].actionId).toBe("pay-card-a");
  });

  it("handles empty Act state cleanly when all eligible actions are completed", () => {
    let state = makeState();
    state = applyActionCompletion(state, "pay-card-a", { timestamp: "2026-12-25T11:00:00Z" });
    state = applyActionCompletion(state, "setup-autopay", { timestamp: "2026-12-25T11:01:00Z" });
    state = applyActionCompletion(state, "dispute-duplicate", { timestamp: "2026-12-25T11:02:00Z" });

    const evaluation = evaluatePlan(state.snapshot, state.completedActionIds);
    const flow = buildModelFlow(state, evaluation);

    expect(flow.act.topAction).toBeNull();
    expect(flow.act.completedCount).toBe(3);
    expect(flow.prioritize).toHaveLength(0);
    expect(flow.connect.autopayEnabled).toBe(true);
    expect(flow.connect.activeDuplicateTradelines).toBe(0);
    expect(flow.connect.disputedTradelines).toBe(1);
  });
});
