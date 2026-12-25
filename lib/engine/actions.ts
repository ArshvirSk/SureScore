import { ENGINE_CONFIG } from "./config";
import {
  CandidateAction,
  EngineConfig,
  EngineSignals,
  EvaluationOptions,
  UserSnapshot,
} from "./types";

function formatINRPlain(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function roundTo1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Step 2: Generate candidate improvement actions from the user snapshot & signals.
 * Note: Guardrails (step 3) handle eligibility filtering, including cash caps & idempotency.
 */
export function generateCandidateActions(
  snapshot: UserSnapshot,
  signals: EngineSignals,
  config: EngineConfig = ENGINE_CONFIG,
  options: EvaluationOptions = {}
): CandidateAction[] {
  const candidates: CandidateAction[] = [];
  const cardA = snapshot.cards.find((c) => c.id === "card-a") ?? snapshot.cards[0];

  if (cardA) {
    // 1. Primary utilisation action: Pay ₹4,000 on Card A (or simulated amount)
    const rawAmount =
      options.simulatedCardAPayment !== undefined
        ? Math.round(options.simulatedCardAPayment)
        : Math.min(config.payCardA.defaultAmount, cardA.balance);

    if (cardA.balance > 0) {
      const paymentPoints = Math.min(
        config.payCardA.maxPoints,
        roundTo1((Math.max(0, rawAmount) / 1000) * config.payCardA.pointsPerThousandRs)
      );
      const projectedBalance = Math.max(0, cardA.balance - Math.max(0, rawAmount));
      const projectedUtil =
        cardA.limit > 0 ? roundTo1((projectedBalance / cardA.limit) * 100) : 0;

      candidates.push({
        id: "pay-card-a",
        title: `Pay ${formatINRPlain(rawAmount)} on ${cardA.name}`,
        shortTitle: `Pay ${formatINRPlain(rawAmount)}`,
        category: "utilisation",
        summary: `Lowers ${cardA.name} balance from ${formatINRPlain(cardA.balance)} to ${formatINRPlain(projectedBalance)}, bringing utilisation from ${signals.utilisationPct}% to ${projectedUtil}%.`,
        expectedOutcome: `${projectedUtil}% utilisation (target ${config.utilisationTargetPct}% design choice)`,
        timelineLabel: `Before ${cardA.nextDueLabel}`,
        paymentAmount: rawAmount,
        targetCardId: cardA.id,
        inputs: {
          points: paymentPoints,
          probabilityOfSuccess: config.payCardA.probabilityOfSuccess,
          urgency: config.payCardA.urgency,
          effort: config.payCardA.effort,
        },
        assumptionsNote: config.payCardA.assumptionsNote,
        appliedScoreDelta: Math.round(paymentPoints * config.payCardA.appliedScoreFactor),
      });

      // Full-payoff candidate included so guardrails transparently filter unsafe cash outflows
      if (cardA.balance > config.payCardA.defaultAmount || cardA.balance > snapshot.availableCash) {
        const fullPoints = Math.min(
          config.payCardA.maxPoints,
          roundTo1((cardA.balance / 1000) * config.payCardA.pointsPerThousandRs)
        );
        candidates.push({
          id: "pay-full-card-a",
          title: `Pay full ${formatINRPlain(cardA.balance)} on ${cardA.name}`,
          shortTitle: `Pay full balance`,
          category: "utilisation",
          summary: `Clears the entire ${formatINRPlain(cardA.balance)} balance on ${cardA.name} to reach 0% utilisation.`,
          expectedOutcome: "0% utilisation immediately after reporting",
          timelineLabel: `Before ${cardA.nextDueLabel}`,
          paymentAmount: cardA.balance,
          targetCardId: cardA.id,
          inputs: {
            points: fullPoints,
            probabilityOfSuccess: config.payFullCardA.probabilityOfSuccess,
            urgency: config.payFullCardA.urgency,
            effort: config.payFullCardA.effort,
          },
          assumptionsNote: config.payFullCardA.assumptionsNote,
          appliedScoreDelta: Math.round(fullPoints * config.payFullCardA.appliedScoreFactor),
        });
      }
    }

    // 2. Payment hygiene action: Set up autopay
    candidates.push({
      id: "setup-autopay",
      title: `Set up autopay on ${cardA.name}`,
      shortTitle: "Set up autopay",
      category: "payment_hygiene",
      summary:
        signals.totalPayments > 0
          ? `Automates at least the minimum due (${formatINRPlain(cardA.minDue)}) ahead of ${cardA.nextDueLabel} to protect your ${signals.paymentStreakMonths}-month on-time streak.`
          : `Automates at least the minimum due (${formatINRPlain(cardA.minDue)}) ahead of ${cardA.nextDueLabel} to help ensure on-time payments.`,
      expectedOutcome: "Protects on-time payment streak automatically",
      timelineLabel: "Takes ~5 min",
      targetCardId: cardA.id,
      inputs: {
        points: config.setupAutopay.points,
        probabilityOfSuccess: config.setupAutopay.probabilityOfSuccess,
        urgency: config.setupAutopay.urgency,
        effort: config.setupAutopay.effort,
      },
      assumptionsNote: config.setupAutopay.assumptionsNote,
      appliedScoreDelta: config.setupAutopay.appliedScoreDelta,
    });
  }

  // 3. Bureau accuracy action: Dispute duplicate tradeline
  const duplicateTradeline = snapshot.tradelines.find(
    (t) => Boolean(t.isDuplicateOf) && t.status === "active"
  );

  if (duplicateTradeline) {
    candidates.push({
      id: "dispute-duplicate",
      title: "Dispute duplicate tradeline",
      shortTitle: "Dispute duplicate",
      category: "bureau_accuracy",
      summary: `Flag duplicate ${duplicateTradeline.lender} entry (${duplicateTradeline.accountRef}, ${formatINRPlain(duplicateTradeline.reportedBalance)}) reported twice on your file.`,
      expectedOutcome: "Removes double-counted loan balance if upheld",
      timelineLabel: "30–45 day bureau window",
      targetTradelineId: duplicateTradeline.id,
      inputs: {
        points: config.disputeDuplicate.points,
        probabilityOfSuccess: config.disputeDuplicate.probabilityOfSuccess,
        urgency: config.disputeDuplicate.urgency,
        effort: config.disputeDuplicate.effort,
      },
      assumptionsNote: config.disputeDuplicate.assumptionsNote,
      appliedScoreDelta: config.disputeDuplicate.appliedScoreDelta,
    });
  }

  return candidates;
}
