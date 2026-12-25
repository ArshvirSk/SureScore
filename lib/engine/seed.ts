import { ENGINE_CONFIG } from "./config";
import { UserSnapshot } from "./types";

/**
 * Deterministic seeded demo user snapshot.
 * Card A: limit ₹10,000, balance ₹7,200 (72% utilisation), next due 5 January.
 * Score trend ends at 612 (illustrative).
 */
export function createSeedSnapshot(): UserSnapshot {
  return {
    userName: "Aarav Sharma",
    profileLabel: "Demo profile (seeded mock data)",
    availableCash: 5500,
    cashSafetyNote:
      "The engine never suggests paying more than the available cash you enter.",
    lastSyncedAt: "2026-12-25T10:30:00+05:30",
    cards: [
      {
        id: "card-a",
        name: "Card A",
        issuer: "Example Bank Rewards (Demo)",
        last4: "4821",
        limit: 10000,
        balance: 7200,
        minDue: 360,
        nextDueDate: "2027-01-05",
        nextDueLabel: "5 January",
        autopayEnabled: false,
      },
    ],
    // 12 months labelled seeded demo history (chronological; most recent 9 on-time, streak = 9).
    // Used as mock history for the optional ML P(success) estimate.
    paymentHistory: [
      { id: "p-01", month: "2026-01", label: "Jan 26", accountId: "card-a", amountDue: 1800, amountPaid: 1800, status: "on_time" },
      { id: "p-02", month: "2026-02", label: "Feb 26", accountId: "card-a", amountDue: 2400, amountPaid: 2400, status: "on_time" },
      { id: "p-03", month: "2026-03", label: "Mar 26", accountId: "card-a", amountDue: 3100, amountPaid: 360, status: "late_30" },
      { id: "p-04", month: "2026-04", label: "Apr 26", accountId: "card-a", amountDue: 2900, amountPaid: 2900, status: "on_time" },
      { id: "p-05", month: "2026-05", label: "May 26", accountId: "card-a", amountDue: 2100, amountPaid: 2100, status: "on_time" },
      { id: "p-06", month: "2026-06", label: "Jun 26", accountId: "card-a", amountDue: 3500, amountPaid: 3500, status: "on_time" },
      { id: "p-07", month: "2026-07", label: "Jul 26", accountId: "card-a", amountDue: 4200, amountPaid: 4200, status: "on_time" },
      { id: "p-08", month: "2026-08", label: "Aug 26", accountId: "card-a", amountDue: 5100, amountPaid: 5100, status: "on_time" },
      { id: "p-09", month: "2026-09", label: "Sep 26", accountId: "card-a", amountDue: 4800, amountPaid: 4800, status: "on_time" },
      { id: "p-10", month: "2026-10", label: "Oct 26", accountId: "card-a", amountDue: 6000, amountPaid: 6000, status: "on_time" },
      { id: "p-11", month: "2026-11", label: "Nov 26", accountId: "card-a", amountDue: 6500, amountPaid: 6500, status: "on_time" },
      { id: "p-12", month: "2026-12", label: "Dec 26", accountId: "card-a", amountDue: 7200, amountPaid: 7200, status: "on_time" },
    ],
    enquiries: [
      {
        id: "enq-1",
        date: "2026-10-14",
        lender: "Metro FinCorp (Demo)",
        productType: "Credit Card",
        withinLast6Months: true,
      },
      {
        id: "enq-2",
        date: "2026-08-03",
        lender: "Peak Personal Loans (Demo)",
        productType: "Personal Loan",
        withinLast6Months: true,
      },
    ],
    tradelines: [
      {
        id: "tl-card-a",
        accountRef: "CC-XXXX-4821",
        lender: "Example Bank (Demo)",
        productType: "Credit Card",
        reportedBalance: 7200,
        openedDate: "2024-06-12",
        status: "active",
      },
      {
        id: "tl-loan-1",
        accountRef: "PL-XXXX-9034",
        lender: "Horizon Finance (Demo)",
        productType: "Personal Loan",
        reportedBalance: 18500,
        openedDate: "2025-02-18",
        status: "active",
      },
      {
        id: "tl-loan-1-dup",
        accountRef: "PL-XXXX-9034",
        lender: "Horizon Finance (Demo)",
        productType: "Personal Loan (Duplicate entry)",
        reportedBalance: 18500,
        openedDate: "2025-02-18",
        status: "active",
        isDuplicateOf: "tl-loan-1",
      },
    ],
    scoreTrend: [
      { month: "Jul", score: 584, illustrative: true },
      { month: "Aug", score: 591, illustrative: true },
      { month: "Sep", score: 588, illustrative: true },
      { month: "Oct", score: 598, illustrative: true },
      { month: "Nov", score: 605, illustrative: true },
      { month: "Dec", score: 612, illustrative: true },
    ],
  };
}

export const SEED_CONFIG_VERSION = ENGINE_CONFIG.version;
