"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { THRESHOLDS, type MetricId } from "@/lib/cwv/thresholds";
import { formatMetricValue } from "@/lib/cwv/format";
import { useHydrated } from "@/lib/use-hydrated";

interface HistoryPoint {
  date: string;
  value: number | null;
}

function CustomTooltip({
  active,
  payload,
  label,
  metric,
}: {
  active?: boolean;
  payload?: { value: number | null }[];
  label?: string;
  metric: MetricId;
}) {
  if (!active || !payload || payload.length === 0 || payload[0].value === null) return null;
  return (
    <div
      style={{
        background: "var(--surface)",
        border: "1px solid var(--border)",
        borderRadius: "0.4rem",
        padding: "0.4rem 0.6rem",
        fontSize: "0.78rem",
        color: "var(--text-primary)",
      }}
    >
      <div style={{ color: "var(--text-muted)", marginBottom: "0.15rem" }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{formatMetricValue(metric, payload[0].value)}</div>
    </div>
  );
}

export function HistoryChart({
  metric,
  color,
  data,
  height = 160,
}: {
  metric: MetricId;
  color: string;
  data: HistoryPoint[];
  height?: number;
}) {
  // See Sparkline.tsx for why this gates on hydration: ResponsiveContainer
  // measures via ResizeObserver, which the server can't do, so the chart
  // itself must only ever render after hydration.
  const mounted = useHydrated();

  const hasData = data.some((d) => d.value !== null);
  if (!mounted || !hasData) {
    return (
      <div
        style={{
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: "0.82rem",
          color: "var(--text-muted)",
        }}
      >
        {hasData ? "" : "No history data yet"}
      </div>
    );
  }

  const goodThreshold = THRESHOLDS[metric].good;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--gridline)" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: "var(--text-muted)" }}
          tickLine={false}
          axisLine={{ stroke: "var(--baseline)" }}
          minTickGap={40}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "var(--text-muted)" }}
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={(v: number) => formatMetricValue(metric, v)}
        />
        <ReferenceLine y={goodThreshold} stroke="var(--status-good)" strokeDasharray="3 3" />
        <Tooltip content={<CustomTooltip metric={metric} />} />
        <Line
          type="monotone"
          dataKey="value"
          stroke={color}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
          connectNulls
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
