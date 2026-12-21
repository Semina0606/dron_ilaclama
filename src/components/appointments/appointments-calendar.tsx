"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { TIME_SLOT_CONFIG } from "@/lib/date";
import type {
  AppointmentDTO,
  BlockedDateDTO,
} from "@/server/services/appointment.service";

const DAY_HEADERS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"] as const;

const MONTH_NAMES_TR = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
] as const;

export interface AppointmentsCalendarProps {
  yearMonth: string; // YYYY-MM
  appointments: AppointmentDTO[];
  blockedDates: BlockedDateDTO[];
  onChangeMonth: (nextYearMonth: string) => void;
}

function shiftMonth(yearMonth: string, delta: number): string {
  const [yStr, mStr] = yearMonth.split("-");
  const date = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + delta, 1));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export default function AppointmentsCalendar({
  yearMonth,
  appointments,
  blockedDates,
  onChangeMonth,
}: AppointmentsCalendarProps) {
  const [yStr, mStr] = yearMonth.split("-");
  const year = Number(yStr);
  const monthIdx = Number(mStr) - 1;
  const firstDay = new Date(Date.UTC(year, monthIdx, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const startOffset = (firstDay.getUTCDay() + 6) % 7; // Pazartesi = 0

  const blockedMap = new Map(blockedDates.map((b) => [b.date, b.reason]));
  const apptByDate = new Map<string, AppointmentDTO[]>();
  for (const appt of appointments) {
    const list = apptByDate.get(appt.date) ?? [];
    list.push(appt);
    apptByDate.set(appt.date, list);
  }

  const cells: Array<{ day: number; iso: string } | null> = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    cells.push({ day: d, iso });
  }

  return (
    <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChangeMonth(shiftMonth(yearMonth, -1))}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          <span>Önceki Ay</span>
        </Button>
        <h2 className="text-base font-bold text-[var(--text)] sm:text-lg">
          {MONTH_NAMES_TR[monthIdx]} {year}
        </h2>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChangeMonth(shiftMonth(yearMonth, 1))}
        >
          <span>Sonraki Ay</span>
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {DAY_HEADERS.map((h) => (
              <div key={h} className="py-1.5">
                {h}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="min-h-24 rounded-xl bg-[var(--surface-2)]/40" />;
              }
              const blockedReason = blockedMap.get(cell.iso);
              const dayItems = apptByDate.get(cell.iso) ?? [];

              return (
                <div
                  key={cell.iso}
                  className={cn(
                    "min-h-24 rounded-xl border p-2 text-xs",
                    blockedReason
                      ? "border-[var(--danger)]/40 bg-[var(--danger-soft)]/50"
                      : "border-[var(--border)] bg-[var(--surface)]",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold tabular-nums text-[var(--text)]">{cell.day}</span>
                    {blockedReason ? (
                      <span className="truncate text-[10px] font-semibold text-[var(--danger-ink)]">
                        Kapalı
                      </span>
                    ) : null}
                  </div>

                  {blockedReason ? (
                    <p className="mt-1 truncate text-[11px] text-[var(--danger-ink)]">
                      {blockedReason}
                    </p>
                  ) : null}

                  <div className="mt-1.5 space-y-1">
                    {dayItems.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className={cn(
                          "truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold",
                          item.status === "APPROVED"
                            ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                            : item.status === "PENDING"
                              ? "bg-[var(--info-soft)] text-[var(--info-ink)]"
                              : item.status === "CANCELLED"
                                ? "bg-[var(--danger-soft)] text-[var(--danger-ink)] line-through"
                                : "bg-[var(--surface-2)] text-[var(--text)]",
                        )}
                        title={`${TIME_SLOT_CONFIG[item.timeSlot].label} — ${item.customerName}`}
                      >
                        {TIME_SLOT_CONFIG[item.timeSlot].label[0]}· {item.customerName}
                      </div>
                    ))}
                    {dayItems.length > 3 ? (
                      <p className="text-[10px] font-semibold text-[var(--text-muted)]">
                        +{dayItems.length - 3} daha
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
