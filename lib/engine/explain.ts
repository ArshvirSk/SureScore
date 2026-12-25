import { ENGINE_CONFIG } from "./config";
import { ML_MODEL, MLModelArtifact, predictPaymentProbability } from "./mlInference";
import { evaluatePlan } from "./ranker";
import {
  ActionId,
  EngineConfig,
  RankedAction,
  UserSnapshot,
} from "./types";

export interface RankComparisonExplanation {
  higherId: ActionId;
  lowerId: ActionId;
  higherTitle: string;
  lowerTitle: string;
  margin: number;
  headline: string;
  bullets: string[];
}

export interface ProbabilityWaterfallStep {
  id: string;
  label: string;
  fromProb: number;
  toProb: number;
  deltaPp: number;
  logOddsDelta: number;
  note: string;
}

export interface ProbabilityWaterfall {
  baseInterceptProb: number;
  finalProb: number;
  datasetMeanRate: number;
  steps: ProbabilityWaterfallStep[];
}

export interface SimulatorThreshold {
  targetId: ActionId;
  targetTitle: string;
  targetPriority: number;
  /** Exact payment amount (rounded to ₹100 down) where Pay drops below this action */
  payAmountToBeat: number;
  isCurrentlyAbove: boolean;
}

export interface SimulatorThresholdsSummary {
  cardBalance: number;
  halfBalanceForMl: number;
  payUnitSlope: number; // priority points per ₹1,000 paid
  comparisons: SimulatorThreshold[];
  plainSummary: string;
}

function roundTo1(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatINRPlain(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/**
 * Generates a plain-English pairwise comparison explaining why a higher-ranked
 * action beat the next action right below it, using the exact formula inputs.
 */
export function explainRankComparison(
  higher: RankedAction,
  lower: RankedAction
): RankComparisonExplanation {
  const margin = roundTo2(higher.priorityScore - lower.priorityScore);
  const h = higher.inputs;
  const l = lower.inputs;
  const bullets: string[] = [];

  if (h.points !== l.points) {
    if (h.points > l.points) {
      bullets.push(`More impact points: ${h.points} vs ${l.points}`);
    } else {
      bullets.push(`Fewer impact points (${h.points} vs ${l.points}), offset by other factors`);
    }
  }

  if (h.probabilityOfSuccess !== l.probabilityOfSuccess) {
    if (h.probabilityOfSuccess > l.probabilityOfSuccess) {
      bullets.push(
        `Higher rule P(success): ${h.probabilityOfSuccess.toFixed(1)} vs ${l.probabilityOfSuccess.toFixed(1)}`
      );
    } else {
      bullets.push(
        `Lower rule P(success) (${h.probabilityOfSuccess.toFixed(1)} vs ${l.probabilityOfSuccess.toFixed(1)})`
      );
    }
  }

  if (h.urgency !== l.urgency) {
    bullets.push(
      `Urgency: ${h.urgency.toFixed(1)} vs ${l.urgency.toFixed(1)}`
    );
  }

  if (h.effort !== l.effort) {
    if (h.effort < l.effort) {
      bullets.push(`Less effort required: ${h.effort} vs ${l.effort}`);
    } else {
      bullets.push(`Slightly higher effort (${h.effort} vs ${l.effort})`);
    }
  }

  // Pick the single strongest positive driver for the headline
  const ratios: Array<{ label: string; factor: number }> = [
    {
      label: `more points (${h.points} vs ${l.points})`,
      factor: l.points > 0 ? h.points / l.points : 1,
    },
    {
      label: `higher P(success) (${h.probabilityOfSuccess.toFixed(1)} vs ${l.probabilityOfSuccess.toFixed(1)})`,
      factor:
        l.probabilityOfSuccess > 0
          ? h.probabilityOfSuccess / l.probabilityOfSuccess
          : 1,
    },
    {
      label: `higher urgency (${h.urgency.toFixed(1)} vs ${l.urgency.toFixed(1)})`,
      factor: l.urgency > 0 ? h.urgency / l.urgency : 1,
    },
    {
      label: `lower effort (${h.effort} vs ${l.effort})`,
      factor: h.effort > 0 ? l.effort / h.effort : 1,
    },
  ];
  ratios.sort((a, b) => b.factor - a.factor);
  const topDriver = ratios[0];

  const headline =
    topDriver && topDriver.factor > 1
      ? `Beats ${lower.shortTitle} by +${roundTo1(margin)} priority mainly due to ${topDriver.label}.`
      : `Beats ${lower.shortTitle} by +${roundTo1(margin)} priority (tie-breaker order).`;

  return {
    higherId: higher.id,
    lowerId: lower.id,
    higherTitle: higher.shortTitle,
    lowerTitle: lower.shortTitle,
    margin,
    headline,
    bullets,
  };
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

/**
 * Sequential percentage-point probability waterfall from the exact exported
 * Logistic Regression model. Every step's `fromProb + deltaPp === toProb`.
 */
export function computeProbabilityWaterfall(
  rawFeatures: {
    utilisation: number;
    recent_late_months: number;
    prev_pay_to_bill_ratio: number;
  },
  model: MLModelArtifact = ML_MODEL
): ProbabilityWaterfall {
  const pred = predictPaymentProbability(rawFeatures, model);
  let runningLogit = pred.intercept;
  const baseInterceptProb = sigmoid(runningLogit);
  let prevProb = baseInterceptProb;

  const steps: ProbabilityWaterfallStep[] = pred.contributions.map((c) => {
    runningLogit += c.logOddsContribution;
    const nextProb = sigmoid(runningLogit);
    const deltaPp = roundTo1((nextProb - prevProb) * 100);
    const step: ProbabilityWaterfallStep = {
      id: c.feature,
      label: `${c.label}: ${c.displayValue}`,
      fromProb: prevProb,
      toProb: nextProb,
      deltaPp,
      logOddsDelta: c.logOddsContribution,
      note: c.plainExplanation,
    };
    prevProb = nextProb;
    return step;
  });

  return {
    baseInterceptProb,
    finalProb: pred.probability,
    datasetMeanRate: model.metrics.trainPositiveRate,
    steps,
  };
}

/**
 * Computes exact rupee thresholds where the Card A payment action crosses
 * Autopay or Dispute in the simulator, plus the 50% balance cutoff for ML shadow.
 */
export function computeSimulatorThresholds(
  snapshot: UserSnapshot,
  completedActionIds: ActionId[],
  currentPayment: number,
  config: EngineConfig = ENGINE_CONFIG
): SimulatorThresholdsSummary {
  const card = snapshot.cards.find((c) => c.id === "card-a") ?? snapshot.cards[0];
  const cardBalance = card?.balance ?? 0;
  const halfBalanceForMl = Math.round(cardBalance * 0.5);

  const payUnitSlope =
    (config.payCardA.pointsPerThousandRs *
      config.payCardA.probabilityOfSuccess *
      config.payCardA.urgency) /
    config.payCardA.effort;

  const baseline = evaluatePlan(
    snapshot,
    completedActionIds,
    { simulatedCardAPayment: currentPayment },
    config
  );
  const payAction = baseline.ranked.find((a) => a.id === "pay-card-a");
  const currentPayPriority = payAction?.priorityScore ?? -1;

  const comparisons: SimulatorThreshold[] = baseline.ranked
    .filter((a) => a.id !== "pay-card-a" && a.id !== "pay-full-card-a")
    .map((other) => {
      // Pay beats other when (amount / 1000) * payUnitSlope > other.priorityScore
      const exactAmount = (other.priorityScore / payUnitSlope) * 1000;
      const payAmountToBeat = Math.ceil(exactAmount / 100) * 100;
      return {
        targetId: other.id,
        targetTitle: other.shortTitle,
        targetPriority: other.priorityScore,
        payAmountToBeat,
        isCurrentlyAbove: currentPayPriority > other.priorityScore,
      };
    })
    .sort((a, b) => b.targetPriority - a.targetPriority);

  const parts: string[] = [];
  if (comparisons.length > 0) {
    for (const cmp of comparisons) {
      parts.push(
        `Above ${formatINRPlain(cmp.payAmountToBeat)} beats ${cmp.targetTitle} (${cmp.targetPriority.toFixed(1)})`
      );
    }
  }
  const plainSummary =
    parts.length > 0
      ? `Ranking flip points on ${card?.name ?? "Card A"}: ${parts.join(" · ")}.`
      : `Every rupee repaid earns ${roundTo1(payUnitSlope)} priority per ₹1,000.`;

  return {
    cardBalance,
    halfBalanceForMl,
    payUnitSlope,
    comparisons,
    plainSummary,
  };
}
