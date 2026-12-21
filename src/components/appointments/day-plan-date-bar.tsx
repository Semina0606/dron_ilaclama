"use client";

import { useRouter } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui/input";

export function DayPlanDateBar({ date }: { date: string }) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-2">
      <CalendarDays className="size-4 text-[var(--text-muted)]" aria-hidden="true" />
      <Input
        type="date"
        aria-label="Gün planı tarihi"
        value={date}
        onChange={(e) => {
          if (e.target.value) {
            router.push(`/dashboard/appointments/plan?date=${e.target.value}`);
          }
        }}
        className="w-44"
      />
    </div>
  );
}
