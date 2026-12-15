"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";

type PeriodKey = "week" | "month" | "year";

const PERIOD_OPTIONS = [
  { value: "week", label: "Hafta" },
  { value: "month", label: "Ay" },
  { value: "year", label: "Yıl" },
] as const;

const PLACEHOLDER_BARS: Record<PeriodKey, readonly [number, number][]> = {
  week: [
    [40, 26],
    [55, 32],
    [48, 28],
    [70, 35],
    [60, 30],
    [82, 42],
    [64, 34],
  ],
  month: [
    [45, 30],
    [62, 35],
    [80, 38],
    [55, 33],
    [92, 40],
    [100, 42],
  ],
  year: [
    [35, 22],
    [50, 28],
    [75, 40],
    [90, 45],
    [68, 36],
    [52, 30],
  ],
};

export function RevenueChartCard() {
  const [period, setPeriod] = useState<PeriodKey>("month");
  const bars = PLACEHOLDER_BARS[period];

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
              Faz 6 ile gerçek muhasebe verileri bağlanacak
            </p>
          </div>
        </div>

        <SegmentedControl
          ariaLabel="Grafik dönemi"
          options={PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
        />
      </div>

      <div
        role="img"
        aria-label="Gelir ve gider grafiği yer tutucu iskeleti"
        className="mt-5 flex h-44 items-end gap-3"
      >
        {bars.map(([inc, exp], idx) => (
          <div
            key={`${period}-${idx}`}
            className="flex h-full flex-1 items-end gap-1.5"
          >
            <Skeleton
              className="flex-1 rounded-t-[8px] rounded-b-[4px]"
              style={{ height: `${inc}%` }}
            />
            <Skeleton
              className="flex-1 rounded-t-[8px] rounded-b-[4px] opacity-70"
              style={{ height: `${exp}%` }}
            />
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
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
        <span>Ön muhasebe verisi bekleniyor</span>
      </div>
    </section>
  );
}
