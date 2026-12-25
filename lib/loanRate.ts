export interface LoanRateInput {
  principal: string | number;
  currentRatePct: string | number;
  remainingMonths: string | number;
  targetRatePct: string | number;
  switchingFee?: string | number;
}

export interface LoanRateValidationErrors {
  principal?: string;
  currentRatePct?: string;
  remainingMonths?: string;
  targetRatePct?: string;
  switchingFee?: string;
}

export interface LoanRateResult {
  principal: number;
  currentRatePct: number;
  targetRatePct: number;
  remainingMonths: number;
  switchingFee: number;
  currentEmi: number;
  newEmi: number;
  /** Positive = monthly EMI decreases; negative = monthly EMI increases */
  monthlyEmiSavings: number;
  currentTotalInterest: number;
  newTotalInterest: number;
  /** Positive = interest saved over remaining tenure; negative = extra interest paid */
  grossInterestSaved: number;
  /** grossInterestSaved - switchingFee */
  netSavings: number;
  /** True when switching fee exceeds gross savings (or savings <= 0 with fee > 0) */
  feeExceedsSavings: boolean;
  /** True when target rate > current rate */
  targetHigherThanCurrent: boolean;
  /** True when target rate === current rate */
  targetEqualToCurrent: boolean;
  /** Same-EMI scenario: months needed to pay off at target rate while paying current EMI */
  sameEmiNewMonths: number | null;
  /** Positive = months saved; negative = extra months; null if EMI cannot cover interest */
  sameEmiMonthsSaved: number | null;
  /** Same-EMI scenario total interest (null if unpayable at current EMI) */
  sameEmiTotalInterest: number | null;
  /** Same-EMI gross interest saved vs staying at current rate (null if unpayable) */
  sameEmiGrossInterestSaved: number | null;
}

export interface LoanRateEvaluation {
  valid: boolean;
  errors: LoanRateValidationErrors;
  result?: LoanRateResult;
}

function parseNumber(value: string | number | undefined, defaultValue?: number): number {
  if (value === undefined) {
    return defaultValue !== undefined ? defaultValue : Number.NaN;
  }
  if (typeof value === "number") return value;
  const cleaned = value.trim().replace(/[₹,%\s]/g, "");
  if (cleaned === "") {
    return defaultValue !== undefined ? defaultValue : Number.NaN;
  }
  return Number(cleaned);
}

/**
 * Standard reducing-balance monthly EMI formula.
 * When annualRatePct === 0, returns principal / months.
 */
export function calculateMonthlyEmi(
  principal: number,
  annualRatePct: number,
  months: number
): number {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRatePct / 1200;
  if (r === 0) {
    return principal / months;
  }
  const factor = Math.pow(1 + r, months);
  return (principal * r * factor) / (factor - 1);
}

/**
 * Solves for the number of months to repay `principal` at `annualRatePct`
 * while keeping the monthly payment fixed at `emi`.
 * Returns null if `emi` does not exceed the first month's interest.
 */
export function calculateMonthsForFixedEmi(
  principal: number,
  annualRatePct: number,
  emi: number
): number | null {
  if (principal <= 0 || emi <= 0) return null;
  const r = annualRatePct / 1200;
  if (r === 0) {
    return Math.ceil(principal / emi);
  }
  const firstMonthInterest = principal * r;
  if (emi <= firstMonthInterest) {
    return null;
  }
  const months = -Math.log(1 - (principal * r) / emi) / Math.log(1 + r);
  return Math.max(1, Math.ceil(months));
}

export function evaluateLoanRate(input: LoanRateInput): LoanRateEvaluation {
  const errors: LoanRateValidationErrors = {};

  const principal = parseNumber(input.principal);
  const currentRatePct = parseNumber(input.currentRatePct);
  const remainingMonths = parseNumber(input.remainingMonths);
  const targetRatePct = parseNumber(input.targetRatePct);
  const switchingFee = parseNumber(input.switchingFee, 0);

  if (!Number.isFinite(principal) || principal <= 0) {
    errors.principal = "Enter an outstanding loan amount greater than ₹0.";
  }

  if (!Number.isFinite(currentRatePct) || currentRatePct < 0 || currentRatePct > 50) {
    errors.currentRatePct = "Enter a current interest rate between 0% and 50%.";
  }

  if (
    !Number.isFinite(remainingMonths) ||
    !Number.isInteger(remainingMonths) ||
    remainingMonths < 1 ||
    remainingMonths > 480
  ) {
    errors.remainingMonths = "Enter remaining tenure as a whole number of months (1–480).";
  }

  if (!Number.isFinite(targetRatePct) || targetRatePct < 0 || targetRatePct > 50) {
    errors.targetRatePct = "Enter a target interest rate between 0% and 50%.";
  }

  if (!Number.isFinite(switchingFee) || switchingFee < 0) {
    errors.switchingFee = "Enter a switching fee of ₹0 or more.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const currentEmi = calculateMonthlyEmi(principal, currentRatePct, remainingMonths);
  const newEmi = calculateMonthlyEmi(principal, targetRatePct, remainingMonths);
  const monthlyEmiSavings = currentEmi - newEmi;

  const currentTotalInterest = currentEmi * remainingMonths - principal;
  const newTotalInterest = newEmi * remainingMonths - principal;
  const grossInterestSaved = currentTotalInterest - newTotalInterest;
  const netSavings = grossInterestSaved - switchingFee;

  const targetHigherThanCurrent = targetRatePct > currentRatePct;
  const targetEqualToCurrent = targetRatePct === currentRatePct;
  const feeExceedsSavings = switchingFee > 0 && netSavings < 0;

  // Same-EMI scenario: keep paying currentEmi at targetRatePct
  let sameEmiNewMonths: number | null;
  let sameEmiMonthsSaved: number | null;
  let sameEmiTotalInterest: number | null;
  let sameEmiGrossInterestSaved: number | null;

  if (targetEqualToCurrent) {
    sameEmiNewMonths = remainingMonths;
    sameEmiMonthsSaved = 0;
    sameEmiTotalInterest = currentTotalInterest;
    sameEmiGrossInterestSaved = 0;
  } else {
    sameEmiNewMonths = calculateMonthsForFixedEmi(
      principal,
      targetRatePct,
      currentEmi
    );
    if (sameEmiNewMonths === null) {
      sameEmiMonthsSaved = null;
      sameEmiTotalInterest = null;
      sameEmiGrossInterestSaved = null;
    } else {
      sameEmiMonthsSaved = remainingMonths - sameEmiNewMonths;
      sameEmiTotalInterest = Math.max(0, currentEmi * sameEmiNewMonths - principal);
      sameEmiGrossInterestSaved = currentTotalInterest - sameEmiTotalInterest;
    }
  }

  return {
    valid: true,
    errors,
    result: {
      principal,
      currentRatePct,
      targetRatePct,
      remainingMonths,
      switchingFee,
      currentEmi,
      newEmi,
      monthlyEmiSavings,
      currentTotalInterest,
      newTotalInterest,
      grossInterestSaved,
      netSavings,
      feeExceedsSavings,
      targetHigherThanCurrent,
      targetEqualToCurrent,
      sameEmiNewMonths,
      sameEmiMonthsSaved,
      sameEmiTotalInterest,
      sameEmiGrossInterestSaved,
    },
  };
}

export interface RequestDraftOptions {
  result: LoanRateResult;
  confirmOnTimePayments: boolean;
  lenderName?: string;
}

/**
 * Generates an editable request email asking the lender to review/reprice the loan.
 * Mentions on-time payments ONLY when `confirmOnTimePayments` is explicitly true.
 */
export function buildRepriceRequestDraft({
  result,
  confirmOnTimePayments,
  lenderName,
}: RequestDraftOptions): string {
  const lender = lenderName?.trim() ? lenderName.trim() : "[Lender Name]";
  const formattedPrincipal = `₹${Math.round(result.principal).toLocaleString("en-IN")}`;
  const feeLine =
    result.switchingFee > 0
      ? ` Please also confirm any applicable conversion or processing fee (I am budgeting around ₹${Math.round(result.switchingFee).toLocaleString("en-IN")} in my estimate).`
      : " Please also confirm whether any conversion or processing fee applies.";

  const onTimeParagraph = confirmOnTimePayments
    ? "\n\nI have maintained on-time payments on this loan account and would like this track record considered as part of the review."
    : "";

  return [
    `Subject: Request to review interest rate on my home loan`,
    ``,
    `Dear ${lender} Home Loan Team,`,
    ``,
    `I am writing to request a review of the interest rate on my existing home loan (account no: [Loan Account Number]).`,
    ``,
    `Current loan details:`,
    `- Outstanding principal: ${formattedPrincipal}`,
    `- Current interest rate: ${result.currentRatePct}% p.a.`,
    `- Remaining tenure: ${result.remainingMonths} months`,
    `- Requested rate: ${result.targetRatePct}% p.a.`,
    onTimeParagraph ? onTimeParagraph.trimStart() : null,
    `Could you please review whether my loan is eligible for repricing closer to ${result.targetRatePct}% p.a. and share the revised EMI and tenure options?${feeLine}`,
    ``,
    `Thank you for your time and help.`,
    ``,
    `Best regards,`,
    `[Your Name]`,
    `[Phone Number]`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}
