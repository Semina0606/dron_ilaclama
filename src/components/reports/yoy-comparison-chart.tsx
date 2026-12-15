"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoneyTR } from "@/lib/format";

export default function YoYComparisonChart({
  rows,
}: {
  rows: Array<{ metric: string; current: number; previous: number }>;
}) {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="metric"
            tick={{ fontSize: 12, fill: "var(--text-muted)" }}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            tickFormatter={(v: number) => `${Math.round(v / 1000)}b`}
          />
          <Tooltip
            formatter={(value) => formatMoneyTR(String(value ?? 0))}
            contentStyle={{
              borderRadius: "12px",
              borderColor: "var(--border)",
              backgroundColor: "var(--surface)",
              color: "var(--text)",
              fontSize: "12px",
            }}
          />
          <Legend />
          <Bar
            dataKey="previous"
            name="Geçen Yıl Aynı Dönem"
            fill="var(--control-border)"
            radius={[8, 8, 0, 0]}
          />
          <Bar
            dataKey="current"
            name="Seçili Dönem"
            fill="var(--primary)"
            radius={[8, 8, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
