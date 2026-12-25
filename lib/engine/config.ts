import { EngineConfig } from "./types";

/**
 * Single source of truth for all heuristic assumptions used by the SureScore engine.
 * No ML models are used. Every recommendation and decision-log entry records `version`.
 */
export const ENGINE_CONFIG: EngineConfig = {
  version: "1.0.0",
  updatedAt: "2026-12-25",
  scoreBounds: {
    min: 300,
    max: 900,
  },
  // Design choice for coaching users, explicitly NOT a published CIBIL rule.
  utilisationTargetPct: 30,
  utilisationTargetNote:
    "The 30% utilisation target is a product design choice, not a CIBIL rule.",
  payCardA: {
    defaultAmount: 4000,
    // At ₹4,000: 4 × 6 = 24 pts -> 24 × 0.8 × 1.0 ÷ 2 = 9.6
    pointsPerThousandRs: 6,
    maxPoints: 36,
    probabilityOfSuccess: 0.8,
    urgency: 1.0,
    effort: 2,
    // Illustrative score delta when action is completed (~75% of modelled max points)
    appliedScoreFactor: 0.75,
    assumptionsNote:
      "Assumes 6 illustrative points per ₹1,000 repaid (capped at 36), 80% chance the issuer reports lower balance within the next cycle, urgent due to 5 January billing date, and moderate effort to transfer funds.",
  },
  payFullCardA: {
    probabilityOfSuccess: 0.85,
    urgency: 1.0,
    effort: 3,
    appliedScoreFactor: 0.75,
    assumptionsNote:
      "Full payoff maximizes utilisation drop but is checked against available cash so users never compromise essential liquidity.",
  },
  setupAutopay: {
    // 12 × 0.9 × 1.0 ÷ 1.5 = 7.2
    points: 12,
    probabilityOfSuccess: 0.9,
    urgency: 1.0,
    effort: 1.5,
    appliedScoreDelta: 9,
    assumptionsNote:
      "Assumes 12 illustrative points for protecting payment history streak, 90% success probability via e-mandate, urgent ahead of the 5 January due date, and low setup effort.",
  },
  disputeDuplicate: {
    // 30 × 0.5 × 0.8 ÷ 4 = 3.0
    points: 30,
    probabilityOfSuccess: 0.5,
    urgency: 0.8,
    effort: 4,
    appliedScoreDelta: 15,
    assumptionsNote:
      "Assumes 30 illustrative points if the duplicate tradeline is removed, 50% dispute success within the first pass, moderate urgency, and higher paperwork effort.",
  },
};

export const MANDATORY_DISCLAIMER =
  "Illustrative estimate, not an official CIBIL score or a lending decision";
