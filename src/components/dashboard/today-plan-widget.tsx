import Link from "next/link";
import { CalendarClock, Navigation } from "lucide-react";
import { formatDecareTR } from "@/lib/date";
import type { DayPlanPageDataDTO } from "@/server/services/day-plan.service";

export function TodayPlanWidget({
  planData,
  isAdmin,
}: {
  planData: DayPlanPageDataDTO | null;
  isAdmin: boolean;
}) {
  const allStops = planData
    ? [
        ...planData.plans.flatMap((p) =>
          p.stops.map((s) => ({ ...s, operatorName: p.operatorName })),
        ),
        ...(isAdmin
          ? planData.unassignedStops.map((s) => ({
              ...s,
              operatorName: "Atanmadı",
            }))
          : []),
      ]
    : [];

  return (
    <section className="flex h-full flex-col justify-between rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex size-9 items-center justify-center rounded-[12px] bg-[var(--info-soft)] text-[var(--info-ink)]">
              <CalendarClock className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">
                Bugünün Planı
              </h2>
              <p className="text-xs tabular-nums text-[var(--text-muted)]">
                {allStops.length} durak planlandı
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/appointments/plan"
            className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[var(--primary-soft)] px-3 text-xs font-semibold text-[var(--primary-ink)] hover:opacity-90"
          >
            <Navigation className="size-3.5" aria-hidden="true" />
            <span>Rota Planı</span>
          </Link>
        </div>

        {allStops.length === 0 ? (
          <p className="mt-4 rounded-[12px] border border-dashed border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">
            Bugün için planlanmış randevu veya operasyon bulunmuyor.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {allStops.slice(0, 5).map((stop, idx) => (
              <li
                key={stop.key}
                className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--surface-2)] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[var(--text)]">
                    {idx + 1}. {stop.customerName} · {stop.fieldName}
                  </p>
                  <p className="truncate text-[var(--text-muted)]">
                    {stop.region} · {stop.operatorName}
                  </p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums text-[var(--text)]">
                  {formatDecareTR(stop.estimatedDecare)} da
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {allStops.length > 5 ? (
        <Link
          href="/dashboard/appointments/plan"
          className="mt-3 text-xs font-semibold text-[var(--primary-ink)] hover:underline"
        >
          +{allStops.length - 5} durak daha görüntüle →
        </Link>
      ) : null}
    </section>
  );
}
