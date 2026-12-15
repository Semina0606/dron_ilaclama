"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import type { MonthlyCashflowPoint } from "@/server/services/finance-query.service";

const DynamicDashboardBar = dynamic(
  () =>
    import("@/components/dashboard/revenue-bar-inner").then(
      (m) => m.RevenueBarInner,
    ),
  {
    ssr: false,
    loading: () => <Skeleton className="mt-4 h-48 w-full rounded-xl" />,
  },
);

export interface RevenueChartCardProps {
  monthlySeries?: MonthlyCashflowPoint[];
}

export function RevenueChartCard({ monthlySeries = [] }: RevenueChartCardProps) {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
            <BarChart3 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Gelir – Gider
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Son 6 ayın kesinleşmiş nakit akışı
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/finance"
          className="inline-flex min-h-9 items-center rounded-[12px] border border-[var(--control-border)] px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
        >
          Detaylı Rapor
        </Link>
      </div>

      <DynamicDashboardBar data={monthlySeries} />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-2.5 rounded-[3px] bg-[var(--primary)]"
            />
            Gelir
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-2.5 rounded-[3px] bg-[var(--accent-fill)]"
            />
            Gider
          </span>
        </div>
        <span>Yalnız kesinleşmiş tahsilat ve giderler dahil</span>
      </div>
    </section>
  );
}
