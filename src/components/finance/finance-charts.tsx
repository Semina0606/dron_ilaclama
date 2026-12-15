"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoneyTR } from "@/lib/format";
import type {
  CategoryBreakdownItem,
  MonthlyCashflowPoint,
} from "@/server/services/finance-query.service";

const PIE_TOKEN_COLORS = [
  "var(--primary)",
  "var(--accent-fill)",
  "var(--info)",
  "var(--danger)",
  "var(--primary-ink)",
  "var(--accent-ink)",
  "var(--text-muted)",
];

export interface FinanceChartsProps {
  monthlySeries: MonthlyCashflowPoint[];
  expenseBreakdown: CategoryBreakdownItem[];
}

export function FinanceCharts({
  monthlySeries,
  expenseBreakdown,
}: FinanceChartsProps) {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] lg:col-span-7">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Aylık Gelir – Gider
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Son 6 ayın kesinleşmiş nakit hareketleri
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] bg-[var(--primary)]" />
              Gelir
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] bg-[var(--accent-fill)]" />
              Gider
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlySeries}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--border)"
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: "var(--text-muted)" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "var(--text-muted)" }}
                axisLine={false}
                tickLine={false}
                width={60}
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
      </section>

      <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] lg:col-span-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-[var(--text)]">
            Gider Dağılımı
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Seçili dönemdeki gider kategorileri
          </p>
        </div>

        {expenseBreakdown.length === 0 ? (
          <div className="flex h-64 items-center justify-center text-sm text-[var(--text-muted)]">
            Seçili dönemde gider kaydı bulunmuyor.
          </div>
        ) : (
          <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-2">
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseBreakdown}
                    dataKey="numericAmount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={76}
                    paddingAngle={2}
                  >
                    {expenseBreakdown.map((entry, idx) => (
                      <Cell
                        key={entry.category}
                        fill={PIE_TOKEN_COLORS[idx % PIE_TOKEN_COLORS.length]}
                      />
                    ))}
                  </Pie>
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
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-2 text-xs">
              {expenseBreakdown.map((item, idx) => (
                <li
                  key={item.category}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          PIE_TOKEN_COLORS[idx % PIE_TOKEN_COLORS.length],
                      }}
                    />
                    <span className="truncate text-[var(--text)]">
                      {item.category}
                    </span>
                  </span>
                  <span className="tabular-nums-money font-semibold text-[var(--text)]">
                    {formatMoneyTR(item.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
