"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ProgressChartPoint } from "@/lib/engine";

interface ScoreTrendChartProps {
  data: ProgressChartPoint[];
  hasProjection?: boolean;
}

export function ScoreTrendChart({
  data,
  hasProjection = false,
}: ScoreTrendChartProps) {
  const allValues = data.flatMap((d) => {
    const vals: number[] = [];
    if (d.baseline !== null) vals.push(d.baseline);
    if (d.projected !== null) vals.push(d.projected);
    return vals;
  });

  const safeMin = allValues.length > 0 ? Math.min(...allValues) : 580;
  const safeMax = allValues.length > 0 ? Math.max(...allValues) : 640;
  const minVal = Math.max(300, Math.floor((safeMin - 20) / 10) * 10);
  const maxVal = Math.min(900, Math.ceil((safeMax + 20) / 10) * 10);

  return (
    <div className="space-y-2">
      <div
        className="h-52 w-full sm:h-56"
        aria-label="Illustrative 6-month baseline score trend and optional projected line"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 10, right: 14, left: -18, bottom: 0 }}
          >
            <defs>
              <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0f766e" stopOpacity={0.22} />
                <stop offset="95%" stopColor="#0f766e" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#e2e8f0"
            />
            <XAxis
              dataKey="month"
              tick={{ fill: "#64748b", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[minVal, maxVal]}
              tick={{ fill: "#64748b", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f172a",
                border: "none",
                borderRadius: "10px",
                color: "#ffffff",
                fontSize: "12px",
                padding: "8px 12px",
              }}
              labelStyle={{ color: "#cbd5e1", marginBottom: "2px" }}
              formatter={(value: number, name: string) => {
                if (name === "baseline") {
                  return [`${value} (baseline, illustrative)`, "Baseline"];
                }
                return [`${value} (capped at 900)`, "Illustrative projection"];
              }}
            />
            <Area
              type="monotone"
              dataKey="baseline"
              name="baseline"
              stroke="#0f766e"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#scoreFill)"
              isAnimationActive={false}
              connectNulls={false}
              dot={{ r: 3.5, fill: "#ffffff", stroke: "#0f766e", strokeWidth: 2 }}
              activeDot={{
                r: 5.5,
                fill: "#0f766e",
                stroke: "#ffffff",
                strokeWidth: 2,
              }}
            />
            {hasProjection && (
              <Line
                type="monotone"
                dataKey="projected"
                name="projected"
                stroke="#0369a1"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                isAnimationActive={false}
                connectNulls
                dot={{ r: 4, fill: "#ffffff", stroke: "#0369a1", strokeWidth: 2 }}
                activeDot={{
                  r: 6,
                  fill: "#0369a1",
                  stroke: "#ffffff",
                  strokeWidth: 2,
                }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Clear legend keeping baseline separate from projection */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-5 rounded bg-teal-700" aria-hidden="true" />
          Baseline (illustrative, ends at 612)
        </span>
        {hasProjection ? (
          <span className="inline-flex items-center gap-1.5 text-sky-800">
            <span
              className="inline-block h-0 w-5 border-t-2 border-dashed border-sky-700"
              aria-hidden="true"
            />
            Illustrative projection (completed action points, cap 900)
          </span>
        ) : (
          <span className="text-slate-500">
            Complete an action to plot the dashed illustrative projection
          </span>
        )}
      </div>
    </div>
  );
}
