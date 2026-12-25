import { ENGINE_CONFIG } from "@/lib/engine";
import { formatINR } from "@/lib/format";

interface UtilisationBarProps {
  utilisationPct: number;
  targetPct?: number;
  balance?: number;
  limit?: number;
  label?: string;
  showDesignNote?: boolean;
}

export function UtilisationBar({
  utilisationPct,
  targetPct = ENGINE_CONFIG.utilisationTargetPct,
  balance,
  limit,
  label = "Card A utilisation",
  showDesignNote = true,
}: UtilisationBarProps) {
  const actualPct = Math.max(0, utilisationPct);
  const barWidthPct = Math.min(100, actualPct);
  const status =
    actualPct <= targetPct
      ? {
          text: "Within target",
          badge: "bg-emerald-50 text-emerald-800 ring-emerald-200",
          fill: "bg-emerald-600",
        }
      : actualPct <= 50
        ? {
            text: "Above target",
            badge: "bg-amber-50 text-amber-900 ring-amber-200",
            fill: "bg-amber-500",
          }
        : {
            text: actualPct > 100 ? "Over limit" : "High utilisation",
            badge: "bg-rose-50 text-rose-800 ring-rose-200",
            fill: "bg-rose-600",
          };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="text-sm font-medium text-slate-700">{label}</span>
          {balance !== undefined && limit !== undefined && (
            <span className="ml-2 text-xs text-slate-500 tabular-nums">
              {formatINR(balance)} of {formatINR(limit)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold text-slate-900 tabular-nums">
            {actualPct}%
          </span>
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${status.badge}`}
          >
            {status.text}
          </span>
        </div>
      </div>

      {/* Reserved label row above bar — prevents overlap at 375px and desktop */}
      <div className="relative pt-1">
        <div className="relative mb-1.5 h-5 w-full" aria-hidden="true">
          <span
            className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white"
            style={{ left: `${targetPct}%` }}
          >
            {targetPct}% target
          </span>
        </div>

        {/* Bar with target marker tick */}
        <div
          className="relative h-3.5 w-full rounded-full bg-slate-200/80"
          role="progressbar"
          aria-label={`${label}: ${actualPct} percent`}
          aria-valuenow={actualPct}
          aria-valuemin={0}
          aria-valuemax={Math.max(100, Math.ceil(actualPct))}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${status.fill}`}
            style={{ width: `${barWidthPct}%` }}
          />
          <div
            className="absolute -top-1 bottom-[-4px] w-0.5 rounded-full bg-slate-900"
            style={{ left: `${targetPct}%` }}
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="tabular-nums">0%</span>
        <span className="font-medium text-slate-700 tabular-nums">
          Target: {targetPct}%{showDesignNote ? " · Design choice, not a CIBIL rule" : ""}
        </span>
        <span className="tabular-nums">100%</span>
      </div>
    </div>
  );
}
