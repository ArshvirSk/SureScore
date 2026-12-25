"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ScorePoint } from "@/lib/engine";

interface ScoreTrendChartProps {
  data: ScorePoint[];
}

export function ScoreTrendChart({ data }: ScoreTrendChartProps) {
  const scores = data.map((d) => d.score);
  const minVal = Math.max(300, Math.floor((Math.min(...scores) - 20) / 10) * 10);
  const maxVal = Math.min(900, Math.ceil((Math.max(...scores) + 20) / 10) * 10);

  return (
    <div className="h-52 w-full sm:h-56" aria-label="Illustrative 6-month score trend chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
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
            tick={{ fill: "#64748b", fontSize: 12 }}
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
            itemStyle={{ color: "#99f6e4", fontWeight: 600 }}
            labelStyle={{ color: "#cbd5e1", marginBottom: "2px" }}
            formatter={(value: number) => [`${value} (illustrative)`, "Estimate"]}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke="#0f766e"
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#scoreFill)"
            dot={{ r: 3.5, fill: "#ffffff", stroke: "#0f766e", strokeWidth: 2 }}
            activeDot={{ r: 5.5, fill: "#0f766e", stroke: "#ffffff", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
