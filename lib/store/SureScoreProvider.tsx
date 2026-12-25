"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  ActionId,
  AppState,
  ENGINE_CONFIG,
  EngineResult,
  EstimationMode,
  ML_MODEL,
  ParsedCustomProfile,
  applyActionCompletion,
  buildInitialRecommendationLogs,
  createCustomSnapshot,
  createSeedSnapshot,
  evaluatePlan,
} from "@/lib/engine";

const STORAGE_KEY = "surescore_demo_state_v1";

function createFreshState(): AppState {
  const snapshot = createSeedSnapshot();
  // Use snapshot.lastSyncedAt so SSR and initial client hydration match with zero mismatch.
  const timestamp = snapshot.lastSyncedAt;
  return {
    snapshot,
    completedActionIds: [],
    decisionLog: buildInitialRecommendationLogs(snapshot, timestamp, ENGINE_CONFIG),
    aaConsent: {
      connected: true,
      consentId: "AA-SIM-2026-9841",
      grantedAt: timestamp,
      purpose: "Credit health coaching & action planning (simulated Account Aggregator)",
      fipNames: ["Example Bank Rewards (Demo)", "Horizon Finance (Demo)"],
    },
    configVersion: ENGINE_CONFIG.version,
    profileMode: "demo",
    estimationMode: "rules",
  };
}

interface SureScoreContextValue {
  state: AppState;
  evaluation: EngineResult;
  rulesEvaluation: EngineResult;
  estimationMode: EstimationMode;
  setEstimationMode: (mode: EstimationMode) => void;
  hydrated: boolean;
  isCustomProfile: boolean;
  toastMessage: string | null;
  dismissToast: () => void;
  isConsentOpen: boolean;
  setConsentOpen: (open: boolean) => void;
  isYourNumbersOpen: boolean;
  setYourNumbersOpen: (open: boolean) => void;
  lastCompletedPulse: number;
  lastCompletedActionId: ActionId | null;
  markActionDone: (actionId: ActionId, paymentAmountOverride?: number) => void;
  applyCustomProfile: (data: ParsedCustomProfile) => void;
  backToDemoProfile: () => void;
  resetDemo: () => void;
  grantAAConsent: (fipNames: string[]) => void;
  revokeAAConsent: () => void;
}

const SureScoreContext = createContext<SureScoreContextValue | null>(null);

export function SureScoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => createFreshState());
  const [hydrated, setHydrated] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isConsentOpen, setConsentOpen] = useState(false);
  const [isYourNumbersOpen, setYourNumbersOpen] = useState(false);
  const [lastCompletedPulse, setLastCompletedPulse] = useState(0);
  const [lastCompletedActionId, setLastCompletedActionId] = useState<ActionId | null>(null);
  const isCustomProfile = state.profileMode === "custom";
  const estimationMode: EstimationMode = state.estimationMode ?? "rules";

  // Hydrate persisted state from localStorage on client mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppState;
        if (
          parsed &&
          parsed.snapshot &&
          Array.isArray(parsed.completedActionIds) &&
          Array.isArray(parsed.decisionLog)
        ) {
          setState(parsed);
        }
      }
    } catch {
      // Ignore malformed storage; fall back to seeded state
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist every state change after hydration
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota or privacy mode; fail silently in demo
    }
  }, [state, hydrated]);

  // Auto-dismiss transient feedback toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const rulesEvaluation = useMemo(
    () =>
      evaluatePlan(
        state.snapshot,
        state.completedActionIds,
        { estimationMode: "rules" },
        ENGINE_CONFIG
      ),
    [state.snapshot, state.completedActionIds]
  );

  const evaluation = useMemo(
    () =>
      estimationMode === "rules"
        ? rulesEvaluation
        : evaluatePlan(
            state.snapshot,
            state.completedActionIds,
            { estimationMode: "ml" },
            ENGINE_CONFIG
          ),
    [state.snapshot, state.completedActionIds, estimationMode, rulesEvaluation]
  );

  const setEstimationMode = useCallback((mode: EstimationMode) => {
    setState((prev) => {
      const currentMode: EstimationMode = prev.estimationMode ?? "rules";
      if (currentMode === mode) return prev;
      const now = new Date().toISOString();
      const nextPlan = evaluatePlan(
        prev.snapshot,
        prev.completedActionIds,
        { estimationMode: mode },
        ENGINE_CONFIG
      );
      const top = nextPlan.ranked[0];
      const modelVer = mode === "ml" ? ML_MODEL.modelVersion : undefined;
      const logEntry = {
        id: `log-mode-${mode}-${now}`,
        type: "recommendation" as const,
        timestamp: now,
        configVersion: ENGINE_CONFIG.version,
        estimationMode: mode,
        modelVersion: modelVer,
        actionId: top?.id,
        title:
          mode === "ml"
            ? `Enabled ML shadow estimate (ranking unchanged)${top ? ` — #1: ${top.title}` : ""}`
            : `Switched to Rules view${top ? ` — #1: ${top.title}` : ""}`,
        detail:
          mode === "ml"
            ? "Shown alongside the payment step only; autopay and dispute have no data-based probability."
            : top
              ? `Top priority score is ${top.priorityScore} (${top.formula.expression}).`
              : "No eligible actions left to rank.",
        priorityScore: top?.priorityScore,
        formula: top?.formula,
      };
      return {
        ...prev,
        estimationMode: mode,
        decisionLog: [logEntry, ...prev.decisionLog],
      };
    });
  }, []);

  const markActionDone = useCallback(
    (actionId: ActionId, paymentAmountOverride?: number) => {
      setState((prev) => {
        if (prev.completedActionIds.includes(actionId)) {
          setToastMessage("Already done — no extra change.");
          return prev;
        }
        const next = applyActionCompletion(prev, actionId, {
          timestamp: new Date().toISOString(),
          paymentAmountOverride,
          config: ENGINE_CONFIG,
          estimationMode: prev.estimationMode ?? "rules",
        });
        if (next === prev) {
          return prev;
        }
        const loggedAction = next.decisionLog[0];
        if (loggedAction) {
          setToastMessage(`${loggedAction.title}. Plan re-ranked.`);
        }
        setLastCompletedPulse((n) => n + 1);
        setLastCompletedActionId(actionId);
        return next;
      });
    },
    []
  );

  const applyCustomProfile = useCallback((data: ParsedCustomProfile) => {
    const now = new Date().toISOString();
    const customSnapshot = createCustomSnapshot(data, now);
    const initialLogs = buildInitialRecommendationLogs(
      customSnapshot,
      now,
      ENGINE_CONFIG
    );
    setState({
      snapshot: customSnapshot,
      customBaselineSnapshot: customSnapshot,
      profileMode: "custom",
      completedActionIds: [],
      decisionLog: initialLogs,
      aaConsent: {
        connected: false,
        consentId: "USER-ENTERED",
        grantedAt: null,
        purpose: "Entered directly by you in this browser",
        fipNames: [],
      },
      configVersion: ENGINE_CONFIG.version,
      estimationMode: "rules",
    });
    setLastCompletedPulse(0);
    setLastCompletedActionId(null);
    setYourNumbersOpen(false);
    setToastMessage("Updated plan using your numbers (kept in this browser only).");
  }, []);

  const backToDemoProfile = useCallback(() => {
    const fresh = createFreshState();
    setState(fresh);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setLastCompletedPulse(0);
    setLastCompletedActionId(null);
    setToastMessage("Back to demo profile (72% utilisation, 612 illustrative).");
  }, []);

  const resetDemo = useCallback(() => {
    const fresh = createFreshState();
    const now = new Date().toISOString();
    const resetEntry = {
      id: `log-reset-${now}`,
      type: "demo_reset" as const,
      timestamp: now,
      configVersion: ENGINE_CONFIG.version,
      estimationMode: "rules" as const,
      title: "Demo reset to seeded profile",
      detail:
        "Restored Card A (₹7,200 / ₹10,000, 72% utilisation), score trend ending at 612, and initial recommendations.",
    };
    setState({
      ...fresh,
      decisionLog: [resetEntry, ...fresh.decisionLog],
    });
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setLastCompletedPulse(0);
    setLastCompletedActionId(null);
    setToastMessage("Demo reset to seeded profile (72% utilisation, 612 illustrative).");
  }, []);

  const grantAAConsent = useCallback((fipNames: string[]) => {
    const now = new Date().toISOString();
    const consentId = `AA-SIM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    setState((prev) => ({
      ...prev,
      aaConsent: {
        connected: true,
        consentId,
        grantedAt: now,
        purpose: "Credit health coaching & action planning (simulated Account Aggregator)",
        fipNames,
      },
      decisionLog: [
        {
          id: `log-aa-grant-${now}`,
          type: "aa_consent_granted",
          timestamp: now,
          configVersion: ENGINE_CONFIG.version,
          estimationMode: prev.estimationMode ?? "rules",
          modelVersion:
            (prev.estimationMode ?? "rules") === "ml"
              ? ML_MODEL.modelVersion
              : undefined,
          title: "Account Aggregator consent granted (simulated)",
          detail: `Consent ID ${consentId}. Linked mock FIPs: ${fipNames.join(", ")}. No real bank or bureau API was called.`,
        },
        ...prev.decisionLog,
      ],
    }));
    setToastMessage("Simulated Account Aggregator consent granted.");
  }, []);

  const revokeAAConsent = useCallback(() => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      aaConsent: {
        ...prev.aaConsent,
        connected: false,
        grantedAt: null,
      },
      decisionLog: [
        {
          id: `log-aa-revoke-${now}`,
          type: "aa_consent_revoked",
          timestamp: now,
          configVersion: ENGINE_CONFIG.version,
          estimationMode: prev.estimationMode ?? "rules",
          modelVersion:
            (prev.estimationMode ?? "rules") === "ml"
              ? ML_MODEL.modelVersion
              : undefined,
          title: "Account Aggregator consent paused (simulated)",
          detail:
            "Mock consent revoked by user. Demo continues showing last seeded snapshot.",
        },
        ...prev.decisionLog,
      ],
    }));
    setToastMessage("Simulated AA consent paused.");
  }, []);

  const dismissToast = useCallback(() => setToastMessage(null), []);

  const value = useMemo(
    () => ({
      state,
      evaluation,
      rulesEvaluation,
      estimationMode,
      setEstimationMode,
      hydrated,
      isCustomProfile,
      toastMessage,
      dismissToast,
      isConsentOpen,
      setConsentOpen,
      isYourNumbersOpen,
      setYourNumbersOpen,
      lastCompletedPulse,
      lastCompletedActionId,
      markActionDone,
      applyCustomProfile,
      backToDemoProfile,
      resetDemo,
      grantAAConsent,
      revokeAAConsent,
    }),
    [
      state,
      evaluation,
      rulesEvaluation,
      estimationMode,
      setEstimationMode,
      hydrated,
      isCustomProfile,
      toastMessage,
      dismissToast,
      isConsentOpen,
      isYourNumbersOpen,
      lastCompletedPulse,
      lastCompletedActionId,
      markActionDone,
      applyCustomProfile,
      backToDemoProfile,
      resetDemo,
      grantAAConsent,
      revokeAAConsent,
    ]
  );

  return (
    <SureScoreContext.Provider value={value}>{children}</SureScoreContext.Provider>
  );
}

export function useSureScore(): SureScoreContextValue {
  const ctx = useContext(SureScoreContext);
  if (!ctx) {
    throw new Error("useSureScore must be used within SureScoreProvider");
  }
  return ctx;
}
