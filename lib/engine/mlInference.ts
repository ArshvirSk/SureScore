import mlModelJson from "./mlModel.json";
import {
  MLFeatureContribution,
  MLPredictionExplanation,
  UserSnapshot,
} from "./types";

export interface MLModelArtifact {
  modelVersion: string;
  modelType: string;
  trainedAt: string;
  seed: number;
  dataset: {
    name: string;
    id: number;
    license: string;
    doi: string;
    region: string;
    period: string;
    rowDefinition: string;
    labelDefinition: string;
    alignmentNote: string;
    excludedFeatures: string[];
  };
  labelNotice: string;
  preprocessing: {
    features: Array<"utilisation" | "recent_late_months" | "prev_pay_to_bill_ratio">;
    clips: Record<string, number[]>;
    scalerMean: number[];
    scalerStd: number[];
  };
  coefficients: {
    intercept: number;
    weights: {
      utilisation: number;
      recent_late_months: number;
      prev_pay_to_bill_ratio: number;
    };
  };
  metrics: {
    trainRows: number;
    testRows: number;
    trainClients: number;
    testClients: number;
    trainPositiveRate: number;
    testPositiveRate: number;
    baseRate: { rocAuc: number; brier: number };
    logisticRegression: { rocAuc: number; brier: number };
    lightGbm: { rocAuc: number; brier: number };
  };
  parityVectors: Array<{
    name: string;
    features: {
      utilisation: number;
      recent_late_months: number;
      prev_pay_to_bill_ratio: number;
    };
    expected_probability: number;
  }>;
}

export const ML_MODEL: MLModelArtifact = mlModelJson as MLModelArtifact;

export const ML_PROXY_NOTICE =
  "Trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sigmoid(z: number): number {
  if (z >= 0) {
    const ez = Math.exp(-z);
    return 1 / (1 + ez);
  }
  const ez = Math.exp(z);
  return ez / (1 + ez);
}

function describeContribution(
  feature: MLFeatureContribution["feature"],
  clippedValue: number,
  logOdds: number
): { direction: "up" | "down" | "neutral"; text: string } {
  const direction: "up" | "down" | "neutral" =
    logOdds > 0.05 ? "up" : logOdds < -0.05 ? "down" : "neutral";

  if (feature === "utilisation") {
    const pct = Math.round(clippedValue * 100);
    if (direction === "down") {
      return {
        direction,
        text: `High balance use (${pct}% of limit) lowers the estimate slightly.`,
      };
    }
    if (direction === "up") {
      return {
        direction,
        text: `Lower balance use (${pct}% of limit) raises the estimate slightly.`,
      };
    }
    return {
      direction,
      text: `Balance use (${pct}% of limit) is close to the dataset average (~72%).`,
    };
  }

  if (feature === "recent_late_months") {
    const count = Math.round(clippedValue);
    if (count === 0) {
      return {
        direction,
        text: "No late payments in the last 2 months raises the estimate.",
      };
    }
    return {
      direction,
      text: `${count} late month${count === 1 ? "" : "s"} in the last 2 months lowers the estimate.`,
    };
  }

  // prev_pay_to_bill_ratio
  const pct = Math.round(clippedValue * 100);
  if (direction === "up") {
    return {
      direction,
      text: `Paying ${pct}% of your previous bill raises the estimate strongly.`,
    };
  }
  if (direction === "down") {
    return {
      direction,
      text: `Paying ${pct}% of your previous bill lowers the estimate.`,
    };
  }
  return {
    direction,
    text: `Previous payment share (${pct}%) is close to the dataset average (~9%).`,
  };
}

/**
 * Pure TypeScript Logistic Regression inference matching scikit-learn output identically.
 * Uses only exported preprocessing constants and coefficients from mlModel.json.
 */
export function predictPaymentProbability(
  rawFeatures: {
    utilisation: number;
    recent_late_months: number;
    prev_pay_to_bill_ratio: number;
  },
  model: MLModelArtifact = ML_MODEL
): {
  probability: number;
  intercept: number;
  logit: number;
  contributions: MLFeatureContribution[];
} {
  const names = model.preprocessing.features;
  const labels: Record<MLFeatureContribution["feature"], string> = {
    utilisation: "Utilisation",
    recent_late_months: "Recent late months (last 2)",
    prev_pay_to_bill_ratio: "Previous payment-to-bill ratio",
  };

  let logit = model.coefficients.intercept;
  const contributions: MLFeatureContribution[] = names.map((feature, idx) => {
    const rawValue = rawFeatures[feature];
    const [clipMin, clipMax] = model.preprocessing.clips[feature];
    const clippedValue = clamp(rawValue, clipMin, clipMax);
    const mean = model.preprocessing.scalerMean[idx];
    const std = model.preprocessing.scalerStd[idx];
    const standardizedValue = std > 0 ? (clippedValue - mean) / std : 0;
    const weight = model.coefficients.weights[feature];
    const logOddsContribution = weight * standardizedValue;
    logit += logOddsContribution;

    const { direction, text } = describeContribution(
      feature,
      clippedValue,
      logOddsContribution
    );

    const displayValue =
      feature === "utilisation"
        ? `${Math.round(rawValue * 100)}%`
        : feature === "recent_late_months"
          ? `${Math.round(rawValue)}`
          : `${Math.round(rawValue * 100)}%`;

    return {
      feature,
      label: labels[feature],
      rawValue,
      clippedValue,
      displayValue,
      standardizedValue,
      weight,
      logOddsContribution,
      direction,
      plainExplanation: text,
    };
  });

  return {
    probability: sigmoid(logit),
    intercept: model.coefficients.intercept,
    logit,
    contributions,
  };
}

/**
 * Extracts the 3 non-demographic features strictly from pre-payment history.
 * Returns null if the user has no payment history (e.g., custom profile without history).
 */
export function extractPaymentFeatures(snapshot: UserSnapshot): {
  utilisation: number;
  recent_late_months: number;
  prev_pay_to_bill_ratio: number;
} | null {
  const card = snapshot.cards.find((c) => c.id === "card-a") ?? snapshot.cards[0];
  if (!card || card.limit <= 0) return null;

  const sortedHistory = [...snapshot.paymentHistory]
    .filter((p) => !p.accountId || p.accountId === card.id)
    .sort((a, b) => a.month.localeCompare(b.month));

  // Need at least 2 recent months of history to match the trained 2-month window
  if (sortedHistory.length < 2) return null;

  const lastTwo = sortedHistory.slice(-2);
  const recent_late_months = lastTwo.filter((p) => p.status !== "on_time").length;
  const mostRecent = lastTwo[lastTwo.length - 1];
  const prev_pay_to_bill_ratio =
    mostRecent.amountDue > 0 ? mostRecent.amountPaid / mostRecent.amountDue : 1.0;

  return {
    utilisation: Math.max(0, card.balance / card.limit),
    recent_late_months,
    prev_pay_to_bill_ratio: Math.max(0, prev_pay_to_bill_ratio),
  };
}

/**
 * Evaluates whether ML inference is eligible for a given payment action and returns
 * either the ML prediction + feature contributions, or an explicit rule-based fallback.
 */
export function evaluatePaymentActionML(
  snapshot: UserSnapshot,
  paymentAmount: number | undefined,
  cardBalance: number,
  ruleProbability: number,
  model: MLModelArtifact = ML_MODEL
): MLPredictionExplanation {
  const zeroFeatures = {
    utilisation: 0,
    recent_late_months: 0,
    prev_pay_to_bill_ratio: 0,
  };

  if (paymentAmount === undefined) {
    return {
      usedMl: false,
      modelVersion: model.modelVersion,
      probability: ruleProbability,
      intercept: model.coefficients.intercept,
      logit: 0,
      features: zeroFeatures,
      contributions: [],
      fallbackReason: "non_payment_action",
      fallbackMessage:
        "ML estimate applies only to payment actions. This step stays rule-based.",
      labelNotice: ML_PROXY_NOTICE,
    };
  }

  // Fallback 1: No history (e.g., custom user numbers)
  const features = extractPaymentFeatures(snapshot);
  if (!features) {
    return {
      usedMl: false,
      modelVersion: model.modelVersion,
      probability: ruleProbability,
      intercept: model.coefficients.intercept,
      logit: 0,
      features: zeroFeatures,
      contributions: [],
      fallbackReason: "missing_payment_history",
      fallbackMessage:
        "No payment history is available for your numbers, so SureScore uses the rule-based estimate.",
      labelNotice: ML_PROXY_NOTICE,
    };
  }

  // Fallback 2: Suggested payment is below half the balance (label means >= 50% of bill)
  if (cardBalance > 0 && paymentAmount < 0.5 * cardBalance) {
    return {
      usedMl: false,
      modelVersion: model.modelVersion,
      probability: ruleProbability,
      intercept: model.coefficients.intercept,
      logit: 0,
      features,
      contributions: [],
      fallbackReason: "payment_below_half_balance",
      fallbackMessage:
        "The ML model estimates paying at least half the bill. Because this payment is below half your balance, SureScore uses the rule-based estimate.",
      labelNotice: ML_PROXY_NOTICE,
    };
  }

  const pred = predictPaymentProbability(features, model);
  return {
    usedMl: true,
    modelVersion: model.modelVersion,
    probability: pred.probability,
    intercept: pred.intercept,
    logit: pred.logit,
    features,
    contributions: pred.contributions,
    labelNotice: ML_PROXY_NOTICE,
    outsideTrainingUtilRange: features.utilisation <= 0.3,
  };
}
