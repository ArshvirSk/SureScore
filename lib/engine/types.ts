export type ActionId =
  | "pay-card-a"
  | "pay-full-card-a"
  | "setup-autopay"
  | "dispute-duplicate";

export type ActionCategory = "utilisation" | "payment_hygiene" | "bureau_accuracy";

export interface CardAccount {
  id: string;
  name: string;
  issuer: string;
  last4: string;
  limit: number;
  balance: number;
  minDue: number;
  /** ISO date string, e.g. 2027-01-05 */
  nextDueDate: string;
  /** Human display label, e.g. "5 January" */
  nextDueLabel: string;
  autopayEnabled: boolean;
}

export interface PaymentRecord {
  id: string;
  month: string; // e.g. "2026-12"
  label: string; // e.g. "Dec 26"
  accountId: string;
  amountDue: number;
  amountPaid: number;
  status: "on_time" | "late_30" | "missed";
}

export interface EnquiryRecord {
  id: string;
  date: string; // ISO date
  lender: string;
  productType: string;
  withinLast6Months: boolean;
}

export interface TradelineRecord {
  id: string;
  accountRef: string;
  lender: string;
  productType: string;
  reportedBalance: number;
  openedDate: string;
  status: "active" | "closed" | "disputed";
  isDuplicateOf?: string;
}

export interface ScorePoint {
  month: string; // e.g. "Jul", "Aug"
  score: number;
  illustrative: true;
}

export interface UserSnapshot {
  userName: string;
  profileLabel: string;
  availableCash: number;
  cashSafetyNote: string;
  cards: CardAccount[];
  paymentHistory: PaymentRecord[];
  enquiries: EnquiryRecord[];
  tradelines: TradelineRecord[];
  scoreTrend: ScorePoint[];
  lastSyncedAt: string;
}

export interface EngineSignals {
  totalBalance: number;
  totalLimit: number;
  utilisationPct: number;
  utilisationTargetPct: number;
  utilisationGapPct: number;
  amountToReachTarget: number;
  paymentStreakMonths: number;
  onTimePayments: number;
  totalPayments: number;
  onTimeRatePct: number;
  enquiriesLast6Months: number;
  totalEnquiries: number;
  duplicateTradelineCount: number;
  autopayEnabledCount: number;
  accountsMissingAutopay: number;
  currentScoreEstimate: number;
  nextDueDate: string;
  nextDueLabel: string;
}

export type EstimationMode = "rules" | "ml";

export type MLFallbackReason =
  | "non_payment_action"
  | "missing_payment_history"
  | "payment_below_half_balance";

export interface MLFeatureContribution {
  feature: "utilisation" | "recent_late_months" | "prev_pay_to_bill_ratio";
  label: string;
  rawValue: number;
  clippedValue: number;
  displayValue: string;
  standardizedValue: number;
  weight: number;
  logOddsContribution: number;
  direction: "up" | "down" | "neutral";
  plainExplanation: string;
}

export interface MLSensitivityPoint {
  ratio: number;
  label: string;
  probability: number;
  isCurrent: boolean;
}

export interface MLPredictionExplanation {
  usedMl: boolean;
  /** True when ML is shown strictly as a shadow estimate without changing ranking */
  shadowOnly: boolean;
  shadowReason: string;
  modelVersion: string;
  probability: number;
  intercept: number;
  logit: number;
  features: {
    utilisation: number;
    recent_late_months: number;
    prev_pay_to_bill_ratio: number;
  };
  contributions: MLFeatureContribution[];
  /** Live sensitivity showing how the estimate shifts at other prior-payment ratios */
  pastPaymentSensitivity: MLSensitivityPoint[];
  pastPaymentAssumptionNote: string;
  fallbackReason?: MLFallbackReason;
  fallbackMessage?: string;
  labelNotice: string;
  outsideTrainingUtilRange?: boolean;
}

export interface ActionAssumptionInputs {
  points: number;
  probabilityOfSuccess: number;
  urgency: number;
  effort: number;
}

export interface CandidateAction {
  id: ActionId;
  title: string;
  shortTitle: string;
  category: ActionCategory;
  summary: string;
  expectedOutcome: string;
  timelineLabel: string;
  /** Optional rupee amount for payment actions */
  paymentAmount?: number;
  targetCardId?: string;
  targetTradelineId?: string;
  inputs: ActionAssumptionInputs;
  assumptionsNote: string;
  /** Approximate illustrative score bump applied when marked done */
  appliedScoreDelta: number;
}

export type GuardrailRuleId =
  | "already_completed"
  | "non_positive_payment"
  | "exceeds_balance"
  | "exceeds_available_cash"
  | "already_enabled"
  | "no_duplicate_found";

export interface GuardrailRejection {
  action: CandidateAction;
  ruleId: GuardrailRuleId;
  reason: string;
}

export interface FormulaBreakdown {
  expression: string;
  points: number;
  probabilityOfSuccess: number;
  urgency: number;
  effort: number;
  rawScore: number;
  priorityScore: number;
  configVersion: string;
  assumptionsNote: string;
  estimationMode?: EstimationMode;
  modelVersion?: string;
  ruleProbabilityOfSuccess?: number;
  mlExplanation?: MLPredictionExplanation;
}

export interface RankedAction extends CandidateAction {
  rank: number;
  priorityScore: number;
  formula: FormulaBreakdown;
}

export interface EngineConfig {
  version: string;
  updatedAt: string;
  scoreBounds: {
    min: number;
    max: number;
  };
  utilisationTargetPct: number;
  utilisationTargetNote: string;
  payCardA: {
    defaultAmount: number;
    pointsPerThousandRs: number;
    maxPoints: number;
    probabilityOfSuccess: number;
    urgency: number;
    effort: number;
    appliedScoreFactor: number;
    assumptionsNote: string;
  };
  payFullCardA: {
    probabilityOfSuccess: number;
    urgency: number;
    effort: number;
    appliedScoreFactor: number;
    assumptionsNote: string;
  };
  setupAutopay: {
    points: number;
    probabilityOfSuccess: number;
    urgency: number;
    effort: number;
    appliedScoreDelta: number;
    assumptionsNote: string;
  };
  disputeDuplicate: {
    points: number;
    probabilityOfSuccess: number;
    urgency: number;
    effort: number;
    appliedScoreDelta: number;
    assumptionsNote: string;
  };
}

export interface EvaluationOptions {
  /** Override the Card A payment amount for what-if simulation */
  simulatedCardAPayment?: number;
  /** Override available cash for what-if guardrail exploration */
  simulatedAvailableCash?: number;
  /** Estimation mode for P(success); defaults to "rules" */
  estimationMode?: EstimationMode;
}

export interface EngineResult {
  configVersion: string;
  estimationMode: EstimationMode;
  modelVersion?: string;
  signals: EngineSignals;
  projectedSignals?: EngineSignals;
  candidates: CandidateAction[];
  eligible: CandidateAction[];
  rejected: GuardrailRejection[];
  ranked: RankedAction[];
}

export type DecisionLogType =
  | "recommendation"
  | "action_done"
  | "action_ignored_duplicate"
  | "aa_consent_granted"
  | "aa_consent_revoked"
  | "demo_reset";

export interface DecisionLogEntry {
  id: string;
  type: DecisionLogType;
  timestamp: string;
  configVersion: string;
  estimationMode?: EstimationMode;
  modelVersion?: string;
  actionId?: ActionId;
  title: string;
  detail: string;
  priorityScore?: number;
  formula?: FormulaBreakdown;
  beforeSignals?: {
    utilisationPct: number;
    currentScoreEstimate: number;
    paymentStreakMonths: number;
    duplicateTradelineCount: number;
    autopayEnabled: boolean;
    availableCash: number;
  };
  afterSignals?: {
    utilisationPct: number;
    currentScoreEstimate: number;
    paymentStreakMonths: number;
    duplicateTradelineCount: number;
    autopayEnabled: boolean;
    availableCash: number;
  };
}

export interface AppState {
  snapshot: UserSnapshot;
  completedActionIds: ActionId[];
  decisionLog: DecisionLogEntry[];
  aaConsent: {
    connected: boolean;
    consentId: string;
    grantedAt: string | null;
    purpose: string;
    fipNames: string[];
  };
  configVersion: string;
  /** Optional profile mode; omitted defaults to "demo" for backward compatibility */
  profileMode?: "demo" | "custom";
  /** Original snapshot entered by the user when profileMode === "custom" */
  customBaselineSnapshot?: UserSnapshot;
  /** Selected P(success) estimation mode; omitted defaults to "rules" */
  estimationMode?: EstimationMode;
}
