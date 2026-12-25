import { ENGINE_CONFIG } from "./config";
import { EngineConfig, EngineSignals, UserSnapshot } from "./types";

function roundTo1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Step 1: Compute structured credit-health signals from a user snapshot.
 * Pure function with zero side effects.
 */
export function computeSignals(
  snapshot: UserSnapshot,
  config: EngineConfig = ENGINE_CONFIG
): EngineSignals {
  const totalBalance = snapshot.cards.reduce((sum, card) => sum + Math.max(0, card.balance), 0);
  const totalLimit = snapshot.cards.reduce((sum, card) => sum + Math.max(0, card.limit), 0);

  const utilisationPct = totalLimit > 0 ? roundTo1((totalBalance / totalLimit) * 100) : 0;
  const targetPct = config.utilisationTargetPct;
  const utilisationGapPct = roundTo1(Math.max(0, utilisationPct - targetPct));

  const targetBalance = (totalLimit * targetPct) / 100;
  const amountToReachTarget = Math.max(0, Math.ceil(totalBalance - targetBalance));

  // Payment streak: count consecutive on-time records working backwards from most recent
  const sortedPayments = [...snapshot.paymentHistory].sort((a, b) =>
    a.month.localeCompare(b.month)
  );
  let paymentStreakMonths = 0;
  for (let i = sortedPayments.length - 1; i >= 0; i -= 1) {
    if (sortedPayments[i].status === "on_time") {
      paymentStreakMonths += 1;
    } else {
      break;
    }
  }

  const totalPayments = sortedPayments.length;
  const onTimePayments = sortedPayments.filter((p) => p.status === "on_time").length;
  const onTimeRatePct =
    totalPayments > 0 ? roundTo1((onTimePayments / totalPayments) * 100) : 0;

  const enquiriesLast6Months = snapshot.enquiries.filter((e) => e.withinLast6Months).length;
  const totalEnquiries = snapshot.enquiries.length;

  const duplicateTradelineCount = snapshot.tradelines.filter(
    (t) => Boolean(t.isDuplicateOf) && t.status === "active"
  ).length;

  const autopayEnabledCount = snapshot.cards.filter((c) => c.autopayEnabled).length;
  const accountsMissingAutopay = snapshot.cards.length - autopayEnabledCount;

  const latestPoint = snapshot.scoreTrend[snapshot.scoreTrend.length - 1];
  const currentScoreEstimate = latestPoint ? latestPoint.score : config.scoreBounds.min;

  const primaryCard = snapshot.cards[0];

  return {
    totalBalance,
    totalLimit,
    utilisationPct,
    utilisationTargetPct: targetPct,
    utilisationGapPct,
    amountToReachTarget,
    paymentStreakMonths,
    onTimePayments,
    totalPayments,
    onTimeRatePct,
    enquiriesLast6Months,
    totalEnquiries,
    duplicateTradelineCount,
    autopayEnabledCount,
    accountsMissingAutopay,
    currentScoreEstimate,
    nextDueDate: primaryCard?.nextDueDate ?? "",
    nextDueLabel: primaryCard?.nextDueLabel ?? "—",
  };
}
