import Link from "next/link";
import { CalendarDays, Clock, Droplets, Thermometer, Wind } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";

export function FlightSuitabilityCard() {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-[12px] bg-[var(--info-soft)] text-[var(--info-ink)]">
            <Wind className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Uçuş Uygunluğu
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Anlık meteoroloji kontrolü
            </p>
          </div>
        </div>
        <StatusBadge variant="flight-ok" label="Hazır değil" />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-[14px] bg-[var(--surface-2)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Wind className="size-3.5" aria-hidden="true" />
            <span>Rüzgâr</span>
          </div>
          <Skeleton className="mt-2 h-5 w-14" />
        </div>
        <div className="rounded-[14px] bg-[var(--surface-2)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Thermometer className="size-3.5" aria-hidden="true" />
            <span>Sıcaklık</span>
          </div>
          <Skeleton className="mt-2 h-5 w-12" />
        </div>
        <div className="rounded-[14px] bg-[var(--surface-2)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Droplets className="size-3.5" aria-hidden="true" />
            <span>Nem</span>
          </div>
          <Skeleton className="mt-2 h-5 w-12" />
        </div>
      </div>

      <p className="mt-3 text-xs text-[var(--text-muted)]">
        Tarla koordinatlarına göre canlı rüzgâr ve yağış analizi Faz 7 ile
        etkinleşecek.
      </p>
    </section>
  );
}

export function TodayPlanCard() {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
            <CalendarDays className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Bugünün Planı
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Günlük ilaçlama zaman çizelgesi
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/appointments"
          className="inline-flex min-h-9 items-center rounded-[12px] border border-[var(--control-border)] px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
        >
          Takvim
        </Link>
      </div>

      <div className="mt-4 space-y-3" aria-label="Bugünün planı yer tutucusu">
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex items-center gap-3 rounded-[14px] bg-[var(--surface-2)]/60 p-3"
          >
            <Skeleton className="h-5 w-12 shrink-0" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-[var(--text-muted)]">
        Bugün için planlı ilaçlama randevuları Faz 4 ile burada listelenecek.
      </p>
    </section>
  );
}

export function UpcomingPaymentsCard() {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <Clock className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Vadesi Yaklaşan Ödemeler
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tahsilat ve gecikme özeti
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/payments"
          className="inline-flex min-h-9 items-center rounded-[12px] border border-[var(--control-border)] px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
        >
          Tümü
        </Link>
      </div>

      <div
        className="mt-4 space-y-2.5"
        aria-label="Vadesi yaklaşan ödemeler yer tutucusu"
      >
        {[0, 1, 2].map((row) => (
          <div
            key={row}
            className="flex items-center gap-3 rounded-[14px] bg-[var(--surface-2)]/60 p-3"
          >
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="h-5 w-24 shrink-0" />
          </div>
        ))}
      </div>

      <p className="mt-3 text-xs text-[var(--text-muted)]">
        Alacak ve vade takibi Faz 6 ile burada gerçek zamanlı görünecek.
      </p>
    </section>
  );
}
