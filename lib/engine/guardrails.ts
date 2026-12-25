import {
  ActionId,
  CandidateAction,
  GuardrailRejection,
  UserSnapshot,
} from "./types";

function formatINRPlain(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export interface GuardrailResult {
  eligible: CandidateAction[];
  rejected: GuardrailRejection[];
}

/**
 * Step 3: Apply deterministic safety and eligibility guardrails.
 * Removes completed, unsafe (exceeds cash), or ineligible actions and explains why.
 */
export function applyGuardrails(
  candidates: CandidateAction[],
  snapshot: UserSnapshot,
  completedActionIds: ActionId[],
  availableCashOverride?: number
): GuardrailResult {
  const completed = new Set<ActionId>(completedActionIds);
  const availableCash =
    availableCashOverride !== undefined
      ? Math.max(0, availableCashOverride)
      : Math.max(0, snapshot.availableCash);

  const eligible: CandidateAction[] = [];
  const rejected: GuardrailRejection[] = [];

  for (const action of candidates) {
    // Rule 1: Already completed (also guarantees idempotency)
    if (completed.has(action.id)) {
      rejected.push({
        action,
        ruleId: "already_completed",
        reason: "Already marked done in this demo session.",
      });
      continue;
    }

    // Rule 2: Payment guardrails
    if (action.paymentAmount !== undefined) {
      const card = snapshot.cards.find((c) => c.id === action.targetCardId);
      if (action.paymentAmount <= 0) {
        rejected.push({
          action,
          ruleId: "non_positive_payment",
          reason: "Payment must be greater than ₹0.",
        });
        continue;
      }

      if (card && action.paymentAmount > card.balance) {
        rejected.push({
          action,
          ruleId: "exceeds_balance",
          reason: `Payment of ${formatINRPlain(action.paymentAmount)} exceeds current ${card.name} balance of ${formatINRPlain(card.balance)}.`,
        });
        continue;
      }

      if (action.paymentAmount > availableCash) {
        rejected.push({
          action,
          ruleId: "exceeds_available_cash",
          reason: `Blocked for safety: ${formatINRPlain(action.paymentAmount)} exceeds available cash of ${formatINRPlain(availableCash)}.`,
        });
        continue;
      }
    }

    // Rule 3: Autopay already enabled
    if (action.id === "setup-autopay") {
      const card = snapshot.cards.find((c) => c.id === action.targetCardId);
      if (card?.autopayEnabled) {
        rejected.push({
          action,
          ruleId: "already_enabled",
          reason: `Autopay is already active on ${card.name}.`,
        });
        continue;
      }
    }

    // Rule 4: Duplicate tradeline already disputed / resolved
    if (action.id === "dispute-duplicate") {
      const hasActiveDuplicate = snapshot.tradelines.some(
        (t) => Boolean(t.isDuplicateOf) && t.status === "active"
      );
      if (!hasActiveDuplicate) {
        rejected.push({
          action,
          ruleId: "no_duplicate_found",
          reason: "No unresolved duplicate tradeline remains on your report.",
        });
        continue;
      }
    }

    eligible.push(action);
  }

  return { eligible, rejected };
}
