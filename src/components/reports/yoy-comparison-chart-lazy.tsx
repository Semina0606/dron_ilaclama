"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

export const LazyYoYComparisonChart = dynamic(
  () => import("@/components/reports/yoy-comparison-chart"),
  {
    ssr: false,
    loading: () => (
      <Skeleton className="h-[300px] w-full rounded-[var(--radius-card)]" />
    ),
  },
);
