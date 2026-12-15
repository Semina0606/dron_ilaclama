"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CloudRain, Thermometer, Wind } from "lucide-react";
import { StatusBadge } from "@/components/shared/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  evaluateFlightSuitability,
  OPEN_METEO_ATTRIBUTION,
  type WeatherForecastDTO,
} from "@/lib/weather";
import { getWeatherPreviewAction } from "@/server/actions/weather.actions";

const LazyHourlyWindChart = dynamic(
  () => import("@/components/weather/hourly-wind-chart"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[110px] w-full rounded-[10px]" />,
  },
);

export interface WeatherInlinePreviewProps {
  fieldId?: string | null;
  dateStr?: string;
  showChart?: boolean;
  onWeatherLoaded?: (snapshot: { windKmh: number; tempC: number }) => void;
}

export function WeatherInlinePreview({
  fieldId,
  dateStr,
  showChart = true,
  onWeatherLoaded,
}: WeatherInlinePreviewProps) {
  const [forecast, setForecast] = useState<WeatherForecastDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const callbackRef = useRef(onWeatherLoaded);

  useEffect(() => {
    callbackRef.current = onWeatherLoaded;
  }, [onWeatherLoaded]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const res = await getWeatherPreviewAction({
        fieldId: fieldId || null,
        date: dateStr,
      });
      if (!active) return;
      if (res.ok && res.data.forecast) {
        setForecast(res.data.forecast);
        callbackRef.current?.({
          windKmh: res.data.forecast.current.windKmh,
          tempC: res.data.forecast.current.tempC,
        });
      } else {
        setForecast(null);
      }
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [fieldId, dateStr]);

  if (loading) {
    return (
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)]/60 p-3">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="mt-2 h-16 w-full" />
      </div>
    );
  }

  if (!forecast) {
    return (
      <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-2 text-xs text-[var(--text-muted)]">
        Hava durumu önizlemesi alınamadı. ({OPEN_METEO_ATTRIBUTION})
      </div>
    );
  }

  const dayMatch = dateStr
    ? forecast.dailySummary.find((d) => d.date === dateStr)
    : null;

  const evalMeta = dayMatch
    ? evaluateFlightSuitability({
        windKmh: dayMatch.maxWindKmh,
        precipProbability: dayMatch.maxPrecipProbability,
        precipMm: dayMatch.totalPrecipMm,
        thresholds: forecast.thresholds,
      })
    : evaluateFlightSuitability({
        windKmh: forecast.current.windKmh,
        precipProbability: forecast.current.precipProbability,
        precipMm: forecast.current.precipMm,
        thresholds: forecast.thresholds,
      });

  const windDisplay = dayMatch ? dayMatch.maxWindKmh : forecast.current.windKmh;
  const tempDisplay = dayMatch ? dayMatch.avgTempC : forecast.current.tempC;
  const precipDisplay = dayMatch
    ? dayMatch.maxPrecipProbability
    : forecast.current.precipProbability;

  return (
    <div className="space-y-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)]/55 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[var(--text)]">
          Hava Uygunluğu — {forecast.locationLabel}
        </div>
        <StatusBadge variant={evalMeta.badgeVariant} label={evalMeta.label} />
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)] tabular-nums">
        <span className="inline-flex items-center gap-1">
          <Wind className="size-3.5" aria-hidden="true" />
          Rüzgâr: <strong className="text-[var(--text)]">{windDisplay.toFixed(1)} km/s</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <Thermometer className="size-3.5" aria-hidden="true" />
          Sıcaklık: <strong className="text-[var(--text)]">{tempDisplay.toFixed(1)} °C</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <CloudRain className="size-3.5" aria-hidden="true" />
          Yağış: <strong className="text-[var(--text)]">%{precipDisplay}</strong>
        </span>
      </div>

      {forecast.isStale && forecast.staleWarning ? (
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent-ink)]">
          <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{forecast.staleWarning}</span>
        </p>
      ) : null}

      {showChart ? (
        <LazyHourlyWindChart
          points={forecast.hourly}
          thresholds={forecast.thresholds}
          height={108}
        />
      ) : null}

      <p className="text-[11px] text-[var(--text-muted)]">
        {evalMeta.reason} · {forecast.attribution}
      </p>
    </div>
  );
}
