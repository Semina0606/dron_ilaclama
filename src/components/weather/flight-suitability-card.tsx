"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  CloudRain,
  Droplets,
  MapPin,
  Thermometer,
  Wind,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTR, TIME_SLOT_CONFIG } from "@/lib/date";
import {
  evaluateFlightSuitability,
  OPEN_METEO_ATTRIBUTION,
  type WeatherForecastDTO,
} from "@/lib/weather";
import type { RiskyAppointmentWeatherDTO } from "@/server/services/weather-alerts.service";

const LazyHourlyWindChart = dynamic(
  () => import("@/components/weather/hourly-wind-chart"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[140px] w-full rounded-[12px]" />,
  },
);

export interface FlightSuitabilityCardProps {
  forecast: WeatherForecastDTO | null;
  riskyAppointments?: RiskyAppointmentWeatherDTO[];
  isAdmin?: boolean;
}

export function FlightSuitabilityCard({
  forecast,
  riskyAppointments = [],
  isAdmin = false,
}: FlightSuitabilityCardProps) {
  if (!forecast) {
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
          <StatusBadge variant="pending" label="Veri alınamadı" />
        </div>
        <p className="mt-4 text-sm text-[var(--text-muted)]">
          Hava durumu servisine şu an ulaşılamıyor. Ayarlar bölümünden varsayılan
          konum koordinatlarını kontrol edebilirsiniz.
        </p>
        <p className="mt-3 text-[11px] text-[var(--text-muted)]">
          {OPEN_METEO_ATTRIBUTION}
        </p>
      </section>
    );
  }

  const currentMeta = evaluateFlightSuitability({
    windKmh: forecast.current.windKmh,
    precipProbability: forecast.current.precipProbability,
    precipMm: forecast.current.precipMm,
    thresholds: forecast.thresholds,
  });

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--info-soft)] text-[var(--info-ink)]">
            <Wind className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Uçuş Uygunluğu
            </h2>
            <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
              <MapPin className="size-3 shrink-0" aria-hidden="true" />
              <span>{forecast.locationLabel}</span>
            </p>
          </div>
        </div>
        <StatusBadge
          variant={currentMeta.badgeVariant}
          label={currentMeta.label}
        />
      </div>

      {forecast.isStale && forecast.staleWarning ? (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-[12px] border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 text-xs font-medium text-[var(--accent-ink)]"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{forecast.staleWarning}</span>
        </div>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-[14px] bg-[var(--surface-2)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Wind className="size-3.5" aria-hidden="true" />
            <span>Rüzgâr</span>
          </div>
          <p className="mt-1 text-base font-bold tabular-nums text-[var(--text)]">
            {forecast.current.windKmh.toFixed(1)} km/s
          </p>
        </div>
        <div className="rounded-[14px] bg-[var(--surface-2)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Thermometer className="size-3.5" aria-hidden="true" />
            <span>Sıcaklık</span>
          </div>
          <p className="mt-1 text-base font-bold tabular-nums text-[var(--text)]">
            {forecast.current.tempC.toFixed(1)} °C
          </p>
        </div>
        <div className="rounded-[14px] bg-[var(--surface-2)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <CloudRain className="size-3.5" aria-hidden="true" />
            <span>Yağış</span>
          </div>
          <p className="mt-1 text-base font-bold tabular-nums text-[var(--text)]">
            %{forecast.current.precipProbability}
          </p>
        </div>
        <div className="rounded-[14px] bg-[var(--surface-2)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Droplets className="size-3.5" aria-hidden="true" />
            <span>Nem</span>
          </div>
          <p className="mt-1 text-base font-bold tabular-nums text-[var(--text)]">
            %{forecast.current.humidity}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-1.5 text-xs font-semibold text-[var(--text-muted)]">
          Önümüzdeki 12 Saat Rüzgâr Tahmini (km/s)
        </p>
        <LazyHourlyWindChart
          points={forecast.hourly}
          thresholds={forecast.thresholds}
          height={140}
        />
      </div>

      {isAdmin && riskyAppointments.length > 0 ? (
        <div className="mt-4 rounded-[14px] border border-[var(--danger)]/40 bg-[var(--danger-soft)]/70 p-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--danger-ink)]">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>
              48 saat içinde hava riskli {riskyAppointments.length} onaylı randevu
            </span>
          </div>
          <ul className="mt-2 space-y-1.5">
            {riskyAppointments.slice(0, 3).map((item) => (
              <li
                key={item.appointmentId}
                className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text)]"
              >
                <span className="truncate font-medium">
                  {item.customerName} · {formatDateTR(item.date)} (
                  {TIME_SLOT_CONFIG[item.timeSlot].label}) — {item.maxWindKmh} km/s
                </span>
                <Link
                  href={`/dashboard/appointments?postpone=${item.appointmentId}`}
                  className="font-semibold text-[var(--danger-ink)] underline underline-offset-2"
                >
                  Ertele
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span>{forecast.attribution}</span>
        {isAdmin ? (
          <Link
            href="/dashboard/settings"
            className="font-semibold text-[var(--primary)] hover:underline"
          >
            Eşikleri düzenle
          </Link>
        ) : null}
      </div>
    </section>
  );
}
