import { ENGINE_CONFIG } from "./config";
import { evaluatePlan } from "./ranker";
import { computeSignals } from "./signals";
import {
  ActionId,
  AppState,
  DecisionLogEntry,
  EngineConfig,
  EstimationMode,
  UserSnapshot,
} from "./types";
import { ML_MODEL } from "./mlInference";

function cloneSnapshot(snapshot: UserSnapshot): UserSnapshot {
  return {
    ...snapshot,
    cards: snapshot.cards.map((c) => ({ ...c })),
    paymentHistory: snapshot.paymentHistory.map((p) => ({ ...p })),
    enquiries: snapshot.enquiries.map((e) => ({ ...e })),
    tradelines: snapshot.tradelines.map((t) => ({ ...t })),
    scoreTrend: snapshot.scoreTrend.map((s) => ({ ...s })),
  };
}

function summarizeSignals(snapshot: UserSnapshot, config: EngineConfig) {
  const s = computeSignals(snapshot, config);
  return {
    utilisationPct: s.utilisationPct,
    currentScoreEstimate: s.currentScoreEstimate,
    paymentStreakMonths: s.paymentStreakMonths,
    duplicateTradelineCount: s.duplicateTradelineCount,
    autopayEnabled: Boolean(snapshot.cards[0]?.autopayEnabled),
    availableCash: snapshot.availableCash,
  };
}

/**
 * Pure, idempotent action completion transition.
 * Marking the same action done twice has NO extra effect (state is returned unchanged).
 */
export function applyActionCompletion(
  state: AppState,
  actionId: ActionId,
  options: {
    timestamp?: string;
    paymentAmountOverride?: number;
    config?: EngineConfig;
    estimationMode?: EstimationMode;
  } = {}
): AppState {
  const config = options.config ?? ENGINE_CONFIG;
  const estimationMode: EstimationMode =
    options.estimationMode ?? state.estimationMode ?? "rules";
  const timestamp = options.timestamp ?? new Date().toISOString();

  // Strict idempotency guard: marking done twice produces zero state change.
  if (state.completedActionIds.includes(actionId)) {
    return state;
  }

  const evaluation = evaluatePlan(
    state.snapshot,
    state.completedActionIds,
    {
      estimationMode,
      ...(options.paymentAmountOverride !== undefined && actionId === "pay-card-a"
        ? { simulatedCardAPayment: options.paymentAmountOverride }
        : {}),
    },
    config
  );

  const rankedAction = evaluation.ranked.find((a) => a.id === actionId);
  if (!rankedAction) {
    return state;
  }

  const beforeSignals = summarizeSignals(state.snapshot, config);
  const nextSnapshot = cloneSnapshot(state.snapshot);
  const cardA = nextSnapshot.cards.find((c) => c.id === "card-a") ?? nextSnapshot.cards[0];

  if (
    (actionId === "pay-card-a" || actionId === "pay-full-card-a") &&
    cardA &&
    rankedAction.paymentAmount
  ) {
    const amount = Math.min(rankedAction.paymentAmount, cardA.balance, nextSnapshot.availableCash);
    cardA.balance = Math.max(0, cardA.balance - amount);
    nextSnapshot.availableCash = Math.max(0, nextSnapshot.availableCash - amount);
  } else if (actionId === "setup-autopay" && cardA) {
    cardA.autopayEnabled = true;
  } else if (actionId === "dispute-duplicate") {
    const dup = nextSnapshot.tradelines.find(
      (t) => Boolean(t.isDuplicateOf) && t.status === "active"
    );
    if (dup) {
      dup.status = "disputed";
    }
  }

  // Update illustrative score trend endpoint (capped at configured max)
  if (nextSnapshot.scoreTrend.length > 0 && rankedAction.appliedScoreDelta > 0) {
    const lastIdx = nextSnapshot.scoreTrend.length - 1;
    const updatedScore = Math.min(
      config.scoreBounds.max,
      nextSnapshot.scoreTrend[lastIdx].score + rankedAction.appliedScoreDelta
    );
    nextSnapshot.scoreTrend[lastIdx] = {
      ...nextSnapshot.scoreTrend[lastIdx],
      score: updatedScore,
    };
  }

  nextSnapshot.lastSyncedAt = timestamp;
  const afterSignals = summarizeSignals(nextSnapshot, config);

  const entry: DecisionLogEntry = {
    id: `log-done-${actionId}-${timestamp}`,
    type: "action_done",
    timestamp,
    configVersion: config.version,
    estimationMode,
    modelVersion: estimationMode === "ml" ? ML_MODEL.modelVersion : undefined,
    actionId,
    title: `Marked done: ${rankedAction.title}`,
    detail:
      nextSnapshot.scoreTrend.length > 0
        ? `Utilisation ${beforeSignals.utilisationPct}% → ${afterSignals.utilisationPct}% · Illustrative score ${beforeSignals.currentScoreEstimate} → ${afterSignals.currentScoreEstimate}.`
        : `Utilisation ${beforeSignals.utilisationPct}% → ${afterSignals.utilisationPct}%.`,
    priorityScore: rankedAction.priorityScore,
    formula: rankedAction.formula,
    beforeSignals,
    afterSignals,
  };

  return {
    ...state,
    snapshot: nextSnapshot,
    completedActionIds: [...state.completedActionIds, actionId],
    decisionLog: [entry, ...state.decisionLog],
    configVersion: config.version,
  };
}

/**
 * Generates initial recommendation entries so the decision log records every recommendation
 * issued on initial load alongside timestamp & config version.
 */
export function buildInitialRecommendationLogs(
  snapshot: UserSnapshot,
  timestamp: string,
  config: EngineConfig = ENGINE_CONFIG,
  estimationMode: EstimationMode = "rules"
): DecisionLogEntry[] {
  const result = evaluatePlan(snapshot, [], { estimationMode }, config);
  return result.ranked.map((action) => ({
    id: `log-rec-${estimationMode}-${action.id}`,
    type: "recommendation" as const,
    timestamp,
    configVersion: config.version,
    estimationMode,
    modelVersion: estimationMode === "ml" ? ML_MODEL.modelVersion : undefined,
    actionId: action.id,
    title: `Recommended #${action.rank}: ${action.title}`,
    detail: action.expectedOutcome,
    priorityScore: action.priorityScore,
    formula: action.formula,
  }));
}
