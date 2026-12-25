import { generateCandidateActions } from "./actions";
import { ENGINE_CONFIG } from "./config";
import { applyGuardrails } from "./guardrails";
import { computeSignals } from "./signals";
import {
  ActionId,
  CandidateAction,
  EngineConfig,
  EngineResult,
  EstimationMode,
  EvaluationOptions,
  FormulaBreakdown,
  MLPredictionExplanation,
  RankedAction,
  UserSnapshot,
} from "./types";
import { ML_MODEL, evaluatePaymentActionML } from "./mlInference";

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatNum(value: number): string {
  return Number.isInteger(value) ? value.toFixed(1) : String(value);
}

export function calculatePriorityBreakdown(
  action: CandidateAction,
  config: EngineConfig = ENGINE_CONFIG,
  mlMeta?: {
    estimationMode: EstimationMode;
    modelVersion?: string;
    ruleProbabilityOfSuccess: number;
    mlExplanation?: MLPredictionExplanation;
  }
): FormulaBreakdown {
  const { points, probabilityOfSuccess, urgency, effort } = action.inputs;
  if (effort <= 0) {
    throw new Error(`Effort must be positive for action ${action.id}`);
  }
  const rawScore = (points * probabilityOfSuccess * urgency) / effort;
  const priorityScore = roundTo2(rawScore);

  const pDisplay =
    mlMeta?.mlExplanation?.usedMl
      ? probabilityOfSuccess.toFixed(2)
      : formatNum(probabilityOfSuccess);
  const expression = `${points} × ${pDisplay} × ${formatNum(urgency)} ÷ ${effort} = ${formatNum(priorityScore)}`;

  return {
    expression,
    points,
    probabilityOfSuccess,
    urgency,
    effort,
    rawScore,
    priorityScore,
    configVersion: config.version,
    assumptionsNote: action.assumptionsNote,
    estimationMode: mlMeta?.estimationMode ?? "rules",
    modelVersion: mlMeta?.modelVersion,
    ruleProbabilityOfSuccess: mlMeta?.ruleProbabilityOfSuccess ?? probabilityOfSuccess,
    mlExplanation: mlMeta?.mlExplanation,
  };
}

/**
 * Step 4: Rank eligible actions by priority = points × P(success) × urgency ÷ effort.
 */
export function rankActions(
  eligible: CandidateAction[],
  config: EngineConfig = ENGINE_CONFIG,
  context?: {
    snapshot?: UserSnapshot;
    estimationMode?: EstimationMode;
  }
): RankedAction[] {
  const estimationMode: EstimationMode = context?.estimationMode ?? "rules";

  const scored = eligible.map((action) => {
    const ruleProbability = action.inputs.probabilityOfSuccess;
    let effectiveAction = action;
    let mlExplanation: MLPredictionExplanation | undefined;

    if (estimationMode === "ml" && context?.snapshot) {
      if (action.id === "pay-card-a" || action.id === "pay-full-card-a") {
        const card =
          context.snapshot.cards.find((c) => c.id === action.targetCardId) ??
          context.snapshot.cards[0];
        mlExplanation = evaluatePaymentActionML(
          context.snapshot,
          action.paymentAmount,
          card?.balance ?? 0,
          ruleProbability,
          ML_MODEL
        );
        if (mlExplanation.usedMl) {
          // Round probability to 4 decimals for clean display while matching model output
          const mlProb = Math.round(mlExplanation.probability * 10000) / 10000;
          effectiveAction = {
            ...action,
            inputs: {
              ...action.inputs,
              probabilityOfSuccess: mlProb,
            },
          };
        }
      }
    }

    const formula = calculatePriorityBreakdown(effectiveAction, config, {
      estimationMode,
      modelVersion: estimationMode === "ml" ? ML_MODEL.modelVersion : undefined,
      ruleProbabilityOfSuccess: ruleProbability,
      mlExplanation,
    });
    return {
      ...effectiveAction,
      rank: 0,
      priorityScore: formula.priorityScore,
      formula,
    };
  });

  scored.sort((a, b) => {
    if (b.formula.rawScore !== a.formula.rawScore) {
      return b.formula.rawScore - a.formula.rawScore;
    }
    if (b.inputs.points !== a.inputs.points) {
      return b.inputs.points - a.inputs.points;
    }
    if (a.inputs.effort !== b.inputs.effort) {
      return a.inputs.effort - b.inputs.effort;
    }
    return a.id.localeCompare(b.id);
  });

  return scored.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

/**
 * Full 4-step deterministic pipeline:
 * 1. Compute signals
 * 2. Generate candidate actions
 * 3. Apply guardrails
 * 4. Rank by priority formula
 */
export function evaluatePlan(
  snapshot: UserSnapshot,
  completedActionIds: ActionId[] = [],
  options: EvaluationOptions = {},
  config: EngineConfig = ENGINE_CONFIG
): EngineResult {
  const signals = computeSignals(snapshot, config);

  let projectedSignals = undefined;
  if (options.simulatedCardAPayment !== undefined) {
    const simulatedAmount = Math.max(0, Math.round(options.simulatedCardAPayment));
    const projectedSnapshot: UserSnapshot = {
      ...snapshot,
      availableCash: Math.max(
        0,
        (options.simulatedAvailableCash ?? snapshot.availableCash) - simulatedAmount
      ),
      cards: snapshot.cards.map((card, index) =>
        index === 0
          ? { ...card, balance: Math.max(0, card.balance - simulatedAmount) }
          : card
      ),
    };
    projectedSignals = computeSignals(projectedSnapshot, config);
  }

  const estimationMode: EstimationMode = options.estimationMode ?? "rules";
  const candidates = generateCandidateActions(snapshot, signals, config, options);
  const { eligible, rejected } = applyGuardrails(
    candidates,
    snapshot,
    completedActionIds,
    options.simulatedAvailableCash
  );
  const ranked = rankActions(eligible, config, { snapshot, estimationMode });

  return {
    configVersion: config.version,
    estimationMode,
    modelVersion: estimationMode === "ml" ? ML_MODEL.modelVersion : undefined,
    signals,
    projectedSignals,
    candidates,
    eligible,
    rejected,
    ranked,
  };
}
