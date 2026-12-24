"use client";

import { Line, LineChart, ResponsiveContainer } from "recharts";
import { useHydrated } from "@/lib/use-hydrated";

export function Sparkline({
  data,
  color,
  height = 32,
}: {
  data: { value: number | null }[];
  color: string;
  height?: number;
}) {
  // Recharts' ResponsiveContainer measures the DOM via ResizeObserver, which
  // doesn't exist on the server. Rendering it only after hydration keeps the
  // server and the hydration-time client markup identical (both render the
  // placeholder below); the real chart swaps in on a later commit.
  const mounted = useHydrated();

  const hasData = data.some((d) => d.value !== null);

  if (!mounted || !hasData) {
    return (
      <div
        style={{
          height,
          display: "flex",
          alignItems: "center",
          fontSize: "0.72rem",
          color: "var(--text-muted)",
        }}
      >
        {hasData ? "" : "No history yet"}
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 2, right: 2, bottom: 2, left: 2 }}>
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
