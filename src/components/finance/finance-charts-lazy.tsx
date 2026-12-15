"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import type { FinanceChartsProps } from "@/components/finance/finance-charts";

const DynamicFinanceCharts = dynamic(
  () =>
    import("@/components/finance/finance-charts").then((m) => m.FinanceCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-7">
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-5">
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    ),
  },
);

export function FinanceChartsLazy(props: FinanceChartsProps) {
  return <DynamicFinanceCharts {...props} />;
}
