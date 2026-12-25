import { UserSnapshot } from "./types";

export interface CustomProfileInput {
  limit: string | number;
  balance: string | number;
  availableCash: string | number;
  nextDueDate: string; // YYYY-MM-DD
  autopayEnabled: boolean;
}

export interface ParsedCustomProfile {
  limit: number;
  balance: number;
  availableCash: number;
  nextDueDate: string;
  nextDueLabel: string;
  autopayEnabled: boolean;
}

export interface CustomProfileValidation {
  valid: boolean;
  errors: Partial<Record<"limit" | "balance" | "availableCash" | "nextDueDate", string>>;
  warnings: string[];
  parsed?: ParsedCustomProfile;
}

function parseAmount(value: string | number): number {
  if (typeof value === "number") return value;
  const cleaned = value.trim().replace(/[₹,\s]/g, "");
  if (cleaned === "") return Number.NaN;
  return Number(cleaned);
}

export function formatDueDateLabel(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return "";
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "";
  }
  const monthName = date.toLocaleString("en-IN", {
    month: "long",
    timeZone: "UTC",
  });
  return `${day} ${monthName}`;
}

export function validateCustomProfile(
  input: CustomProfileInput
): CustomProfileValidation {
  const errors: CustomProfileValidation["errors"] = {};
  const warnings: string[] = [];

  const limit = parseAmount(input.limit);
  const balance = parseAmount(input.balance);
  const availableCash = parseAmount(input.availableCash);
  const nextDueLabel = formatDueDateLabel(input.nextDueDate);

  if (!Number.isFinite(limit) || limit <= 0) {
    errors.limit = "Enter a card limit greater than ₹0.";
  }

  if (!Number.isFinite(balance) || balance < 0) {
    errors.balance = "Enter a balance of ₹0 or more.";
  }

  if (!Number.isFinite(availableCash) || availableCash < 0) {
    errors.availableCash = "Enter available cash of ₹0 or more.";
  }

  if (!nextDueLabel) {
    errors.nextDueDate = "Choose a valid due date.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, warnings };
  }

  if (balance > limit) {
    warnings.push(
      "Your balance is above your card limit (over 100% utilisation)."
    );
  }

  if (availableCash === 0 && balance > 0) {
    warnings.push(
      "With ₹0 available cash, SureScore will not suggest any card payment."
    );
  }

  return {
    valid: true,
    errors,
    warnings,
    parsed: {
      limit: Math.round(limit),
      balance: Math.round(balance),
      availableCash: Math.round(availableCash),
      nextDueDate: input.nextDueDate.trim(),
      nextDueLabel,
      autopayEnabled: Boolean(input.autopayEnabled),
    },
  };
}

/**
 * Builds a clean snapshot from the user's own numbers.
 * Never invents a score, payment history, enquiries, or duplicate tradeline.
 */
export function createCustomSnapshot(
  data: ParsedCustomProfile,
  timestamp = new Date().toISOString()
): UserSnapshot {
  const minDue = Math.min(data.balance, Math.round(data.balance * 0.05));

  return {
    userName: "You",
    profileLabel: "Your numbers (browser only)",
    availableCash: data.availableCash,
    cashSafetyNote:
      "The engine never suggests paying more than the available cash you enter.",
    lastSyncedAt: timestamp,
    cards: [
      {
        id: "card-a",
        name: "Your card",
        issuer: "Entered by you",
        last4: "••••",
        limit: data.limit,
        balance: data.balance,
        minDue,
        nextDueDate: data.nextDueDate,
        nextDueLabel: data.nextDueLabel,
        autopayEnabled: data.autopayEnabled,
      },
    ],
    paymentHistory: [],
    enquiries: [],
    tradelines: [],
    scoreTrend: [],
  };
}
