import { ENGINE_CONFIG } from "./config";
import { evaluatePlan } from "./ranker";
import { createSeedSnapshot } from "./seed";
import { computeSignals } from "./signals";
import {
  ActionId,
  AppState,
  DecisionLogEntry,
  EngineConfig,
  UserSnapshot,
} from "./types";

export interface CompletedTimelineItem {
  id: string;
  actionId?: ActionId;
  title: string;
  detail: string;
  timestamp: string;
  configVersion: string;
  pointsAdded: number;
  /** Points awaiting resolution (e.g. filed dispute), left out of projected score */
  pendingPoints: number;
  projectedScoreAfter: number;
  isDisputeFiled: boolean;
  expression?: string;
  beforeSignals?: DecisionLogEntry["beforeSignals"];
  afterSignals?: DecisionLogEntry["afterSignals"];
}

export interface ProgressChartPoint {
  month: string;
  baseline: number | null;
  projected: number | null;
  label?: string;
}

export interface ProgressSummary {
  configVersion: string;
  baselineScore: number;
  projectedScore: number;
  projectedPointsTotal: number;
  pendingPointsTotal: number;
  scoreCap: number;
  isCappedAtMax: boolean;
  before: {
    utilisationPct: number;
    autopayEnabled: boolean;
    openDisputes: number;
    actionsCompleted: number;
  };
  now: {
    utilisationPct: number;
    autopayEnabled: boolean;
    openDisputes: number;
    activeDuplicates: number;
    actionsCompleted: number;
  };
  eligibleActionsTotal: number;
  completionPct: number;
  /** Completed actions ordered newest-first for timeline display */
  timeline: CompletedTimelineItem[];
  /** Chart series keeping 612 baseline completely separate from dashed projected line */
  chartData: ProgressChartPoint[];
}

/**
 * Pure helper that derives the Dashboard "Your progress" summary from live state
 * and the fixed seeded baseline. Does not mutate state or alter scoring values.
 */
export function buildProgressSummary(
  state: AppState,
  baselineSnapshot: UserSnapshot = createSeedSnapshot(),
  config: EngineConfig = ENGINE_CONFIG
): ProgressSummary {
  const baselineSignals = computeSignals(baselineSnapshot, config);
  const currentSignals = computeSignals(state.snapshot, config);
  const baselineEval = evaluatePlan(baselineSnapshot, [], {}, config);

  const baselineScore = baselineSignals.currentScoreEstimate;
  const scoreCap = config.scoreBounds.max;
  const eligibleActionsTotal = baselineEval.ranked.length;

  // Dedupe completed action log entries by actionId (chronological oldest -> newest)
  const rawDoneChronological = [...state.decisionLog]
    .filter((entry) => entry.type === "action_done")
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const seenActionIds = new Set<string>();
  const uniqueDoneEntries: DecisionLogEntry[] = [];
  for (const entry of rawDoneChronological) {
    const key = entry.actionId ?? entry.id;
    if (seenActionIds.has(key)) continue;
    seenActionIds.add(key);
    uniqueDoneEntries.push(entry);
  }

  let cumulativePoints = 0;
  let pendingPointsTotal = 0;
  const timelineChronological: CompletedTimelineItem[] = uniqueDoneEntries.map(
    (entry) => {
      const modelledPoints = Math.max(0, entry.formula?.points ?? 0);
      const isDisputeFiled = entry.actionId === "dispute-duplicate";
      // Disputes are only filed, not resolved — keep their points pending and out of projection.
      const pointsAdded = isDisputeFiled ? 0 : modelledPoints;
      const pendingPoints = isDisputeFiled ? modelledPoints : 0;

      cumulativePoints += pointsAdded;
      pendingPointsTotal += pendingPoints;
      const projectedScoreAfter = Math.min(scoreCap, baselineScore + cumulativePoints);

      return {
        id: entry.id,
        actionId: entry.actionId,
        title: entry.title.replace(/^Marked done:\s*/i, ""),
        detail: isDisputeFiled
          ? `Dispute filed — ${pendingPoints} pts pending bureau review (not included in projection until resolved).`
          : entry.detail,
        timestamp: entry.timestamp,
        configVersion: entry.configVersion,
        pointsAdded,
        pendingPoints,
        projectedScoreAfter,
        isDisputeFiled,
        expression: entry.formula?.expression,
        beforeSignals: entry.beforeSignals,
        afterSignals: entry.afterSignals,
      };
    }
  );

  const rawProjectedTotal = baselineScore + cumulativePoints;
  const projectedScore = Math.min(scoreCap, rawProjectedTotal);
  const isCappedAtMax = rawProjectedTotal > scoreCap;

  // Count disputes explicitly as "filed", never resolved
  const baselineOpenDisputes = baselineSnapshot.tradelines.filter(
    (t) => t.status === "disputed"
  ).length;
  const currentOpenDisputes = state.snapshot.tradelines.filter(
    (t) => t.status === "disputed"
  ).length;
  const activeDuplicates = state.snapshot.tradelines.filter(
    (t) => Boolean(t.isDuplicateOf) && t.status === "active"
  ).length;

  const actionsCompleted = timelineChronological.length;
  const completionPct =
    eligibleActionsTotal > 0
      ? Math.min(100, Math.round((actionsCompleted / eligibleActionsTotal) * 100))
      : 0;

  // Build chart data: solid baseline (ends at 612) + separate dashed projection branch
  const chartData: ProgressChartPoint[] = baselineSnapshot.scoreTrend.map(
    (point, idx) => {
      const isLastBaseline = idx === baselineSnapshot.scoreTrend.length - 1;
      return {
        month: point.month,
        baseline: point.score,
        projected: isLastBaseline && timelineChronological.length > 0 ? point.score : null,
        label: isLastBaseline ? "Baseline (612)" : undefined,
      };
    }
  );

  timelineChronological.forEach((item, idx) => {
    chartData.push({
      month: `Proj ${idx + 1}`,
      baseline: null,
      projected: item.projectedScoreAfter,
      label: item.title,
    });
  });

  return {
    configVersion: config.version,
    baselineScore,
    projectedScore,
    projectedPointsTotal: cumulativePoints,
    pendingPointsTotal,
    scoreCap,
    isCappedAtMax,
    before: {
      utilisationPct: baselineSignals.utilisationPct,
      autopayEnabled: Boolean(baselineSnapshot.cards[0]?.autopayEnabled),
      openDisputes: baselineOpenDisputes,
      actionsCompleted: 0,
    },
    now: {
      utilisationPct: currentSignals.utilisationPct,
      autopayEnabled: Boolean(state.snapshot.cards[0]?.autopayEnabled),
      openDisputes: currentOpenDisputes,
      activeDuplicates,
      actionsCompleted,
    },
    eligibleActionsTotal,
    completionPct,
    timeline: [...timelineChronological].reverse(),
    chartData,
  };
}
