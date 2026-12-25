import { ENGINE_CONFIG } from "./config";
import {
  AppState,
  CandidateAction,
  DecisionLogEntry,
  EngineConfig,
  EngineResult,
  GuardrailRuleId,
  RankedAction,
} from "./types";

export type FlowStepId =
  | "connect"
  | "diagnose"
  | "guardrails"
  | "prioritize"
  | "act"
  | "learn";

export interface GuardrailAuditItem {
  action: CandidateAction;
  status: "passed" | "rejected";
  ruleId?: GuardrailRuleId;
  reason: string;
}

export interface ConnectSummary {
  simulated: true;
  aaConnected: boolean;
  consentId: string;
  cardName: string;
  limit: number;
  balance: number;
  availableCash: number;
  nextDueLabel: string;
  enquiriesLast6Months: number;
  totalEnquiries: number;
  autopayEnabled: boolean;
  totalTradelines: number;
  activeDuplicateTradelines: number;
  disputedTradelines: number;
}

export interface FlowStepMeta {
  id: FlowStepId;
  number: number;
  title: string;
  shortMetric: string;
  badgeText: string;
  inputsSummary: string;
  ruleSummary: string;
  outputSummary: string;
}

export interface ModelFlowSnapshot {
  configVersion: string;
  connect: ConnectSummary;
  diagnose: {
    utilisationPct: number;
    utilisationTargetPct: number;
    utilisationGapPct: number;
    amountToReachTarget: number;
    paymentStreakMonths: number;
    onTimePayments: number;
    totalPayments: number;
    onTimeRatePct: number;
    enquiriesLast6Months: number;
    duplicateTradelineCount: number;
    currentScoreEstimate: number;
  };
  guardrailAudit: GuardrailAuditItem[];
  prioritize: RankedAction[];
  act: {
    topAction: RankedAction | null;
    completedCount: number;
  };
  learn: {
    recentEntries: DecisionLogEntry[];
    totalEntries: number;
  };
  steps: FlowStepMeta[];
}

function formatINRPlain(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

/**
 * Pure helper that builds every data point for the "How it works" model-flow view
 * directly from live AppState and EngineResult. Zero hard-coded copy or mock overrides.
 */
export function buildModelFlow(
  state: AppState,
  evaluation: EngineResult,
  config: EngineConfig = ENGINE_CONFIG,
  maxLearnEntries = 5
): ModelFlowSnapshot {
  const { snapshot, decisionLog, aaConsent, completedActionIds } = state;
  const { signals, candidates, eligible, rejected, ranked } = evaluation;
  const primaryCard = snapshot.cards[0];

  const activeDuplicateTradelines = snapshot.tradelines.filter(
    (t) => Boolean(t.isDuplicateOf) && t.status === "active"
  ).length;
  const disputedTradelines = snapshot.tradelines.filter(
    (t) => t.status === "disputed"
  ).length;

  const connect: ConnectSummary = {
    simulated: true,
    aaConnected: aaConsent.connected,
    consentId: aaConsent.consentId,
    cardName: primaryCard?.name ?? "Card A",
    limit: primaryCard?.limit ?? signals.totalLimit,
    balance: primaryCard?.balance ?? signals.totalBalance,
    availableCash: snapshot.availableCash,
    nextDueLabel: primaryCard?.nextDueLabel ?? signals.nextDueLabel,
    enquiriesLast6Months: signals.enquiriesLast6Months,
    totalEnquiries: signals.totalEnquiries,
    autopayEnabled: Boolean(primaryCard?.autopayEnabled),
    totalTradelines: snapshot.tradelines.length,
    activeDuplicateTradelines,
    disputedTradelines,
  };

  const eligibleIds = new Set(eligible.map((a) => a.id));
  const rejectionById = new Map(rejected.map((r) => [r.action.id, r]));

  const guardrailAudit: GuardrailAuditItem[] = candidates.map((action) => {
    const rejection = rejectionById.get(action.id);
    if (rejection) {
      return {
        action,
        status: "rejected",
        ruleId: rejection.ruleId,
        reason: rejection.reason,
      };
    }
    if (eligibleIds.has(action.id)) {
      return {
        action,
        status: "passed",
        reason: "Meets cash, balance, and eligibility rules.",
      };
    }
    return {
      action,
      status: "rejected",
      reason: "Filtered out during guardrail evaluation.",
    };
  });

  const passedCount = guardrailAudit.filter((g) => g.status === "passed").length;
  const rejectedCount = guardrailAudit.filter((g) => g.status === "rejected").length;
  const topAction = ranked[0] ?? null;
  const recentEntries = decisionLog.slice(0, maxLearnEntries);

  const steps: FlowStepMeta[] = [
    {
      id: "connect",
      number: 1,
      title: "Connect",
      shortMetric: `${formatINRPlain(connect.balance)} / ${formatINRPlain(connect.limit)}`,
      badgeText: "Simulated",
      inputsSummary: `Mock AA consent (${connect.consentId}, ${connect.aaConnected ? "active" : "paused"}) reading ${connect.cardName}, ${connect.totalTradelines} tradelines, ${connect.totalEnquiries} enquiries, and payment history.`,
      ruleSummary: "Read-only seeded snapshot persisted in browser localStorage. No real bank or bureau API is called.",
      outputSummary: `${connect.cardName} balance ${formatINRPlain(connect.balance)} on ${formatINRPlain(connect.limit)} limit, ${formatINRPlain(connect.availableCash)} cash available, due ${connect.nextDueLabel}.`,
    },
    {
      id: "diagnose",
      number: 2,
      title: "Diagnose",
      shortMetric: `${signals.utilisationPct}% util · ${signals.paymentStreakMonths}m`,
      badgeText: "Signals",
      inputsSummary: `Card balance (${formatINRPlain(signals.totalBalance)}), limit (${formatINRPlain(signals.totalLimit)}), ${signals.totalPayments} payment records, and ${signals.totalEnquiries} enquiries.`,
      ruleSummary: `Compute utilisation % (vs ${signals.utilisationTargetPct}% design target, not a CIBIL rule), consecutive on-time payment streak, and 6-month enquiry count.`,
      outputSummary: `${signals.utilisationPct}% utilisation (${signals.utilisationGapPct}% above target), ${signals.paymentStreakMonths}-month streak, ${signals.enquiriesLast6Months} recent enquiries, ${signals.duplicateTradelineCount} active duplicate.`,
    },
    {
      id: "guardrails",
      number: 3,
      title: "Guardrails",
      shortMetric: `${passedCount} pass · ${rejectedCount} rej`,
      badgeText: "Safety",
      inputsSummary: `${candidates.length} candidate actions, ${formatINRPlain(connect.availableCash)} available cash, ${completedActionIds.length} completed action ID(s), and account states.`,
      ruleSummary: "Reject any action already marked done, exceeding available cash, exceeding balance, non-positive, already enabled, or with no active duplicate.",
      outputSummary: `${passedCount} candidate(s) passed safety checks; ${rejectedCount} rejected with explicit rule reasons.`,
    },
    {
      id: "prioritize",
      number: 4,
      title: "Prioritize",
      shortMetric: topAction ? `Top: ${topAction.priorityScore}` : "0 eligible",
      badgeText: `v${config.version}`,
      inputsSummary: `${passedCount} eligible action(s) paired with fixed assumptions from lib/engine/config.ts (v${config.version}).`,
      ruleSummary: "Rank descending by priority = points × P(success) × urgency ÷ effort (no ML). Ties break by higher points, then lower effort.",
      outputSummary: topAction
        ? `#1 ${topAction.title} (${topAction.formula.expression}) ahead of ${Math.max(0, ranked.length - 1)} other action(s).`
        : "No eligible actions left to rank.",
    },
    {
      id: "act",
      number: 5,
      title: "Act",
      shortMetric: topAction ? topAction.shortTitle : "All done",
      badgeText: topAction ? "Ready" : "Complete",
      inputsSummary: topAction
        ? `Top-ranked action #1: ${topAction.title} (priority ${topAction.priorityScore}).`
        : "No eligible actions remain after guardrails.",
      ruleSummary: "Mark done applies the state change idempotently (marking twice has zero extra effect), updates signals, and immediately re-runs ranking.",
      outputSummary: topAction
        ? `Expected outcome: ${topAction.expectedOutcome}.`
        : `${completedActionIds.length} action(s) completed in this demo session.`,
    },
    {
      id: "learn",
      number: 6,
      title: "Learn",
      shortMetric: `${decisionLog.length} logged`,
      badgeText: "Audit log",
      inputsSummary: `Every issued recommendation, Mark done transition, and simulated AA consent event.`,
      ruleSummary: "Append an immutable log entry with timestamp, config version, formula breakdown, and before/after signal snapshot.",
      outputSummary: `${decisionLog.length} total event(s) stored in localStorage (showing latest ${recentEntries.length}).`,
    },
  ];

  return {
    configVersion: config.version,
    connect,
    diagnose: {
      utilisationPct: signals.utilisationPct,
      utilisationTargetPct: signals.utilisationTargetPct,
      utilisationGapPct: signals.utilisationGapPct,
      amountToReachTarget: signals.amountToReachTarget,
      paymentStreakMonths: signals.paymentStreakMonths,
      onTimePayments: signals.onTimePayments,
      totalPayments: signals.totalPayments,
      onTimeRatePct: signals.onTimeRatePct,
      enquiriesLast6Months: signals.enquiriesLast6Months,
      duplicateTradelineCount: signals.duplicateTradelineCount,
      currentScoreEstimate: signals.currentScoreEstimate,
    },
    guardrailAudit,
    prioritize: ranked,
    act: {
      topAction,
      completedCount: completedActionIds.length,
    },
    learn: {
      recentEntries,
      totalEntries: decisionLog.length,
    },
    steps,
  };
}
