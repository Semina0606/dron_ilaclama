"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoneyTR } from "@/lib/format";
import type { MonthlyCashflowPoint } from "@/server/services/finance-query.service";

export function RevenueBarInner({ data }: { data: MonthlyCashflowPoint[] }) {
  return (
    <div className="mt-4 h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border)"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <Tooltip
            formatter={(value, name) => [
              formatMoneyTR(String(value ?? 0)),
              name === "income" ? "Gelir" : "Gider",
            ]}
            contentStyle={{
              borderRadius: "12px",
              borderColor: "var(--border)",
              backgroundColor: "var(--surface)",
              color: "var(--text)",
              fontSize: "12px",
            }}
          />
          <Bar
            dataKey="income"
            name="income"
            fill="var(--primary)"
            radius={[6, 6, 0, 0]}
          />
          <Bar
            dataKey="expense"
            name="expense"
            fill="var(--accent-fill)"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
