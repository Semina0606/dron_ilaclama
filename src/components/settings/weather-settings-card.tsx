"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2, Save, Wind } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateWeatherSettingsAction } from "@/server/actions/weather.actions";
import type { WeatherSettingsDTO } from "@/server/services/weather.service";

export interface WeatherSettingsCardProps {
  initialSettings: WeatherSettingsDTO;
}

export function WeatherSettingsCard({
  initialSettings,
}: WeatherSettingsCardProps) {
  const [windSafeMax, setWindSafeMax] = useState(String(initialSettings.windSafeMax));
  const [windCautionMax, setWindCautionMax] = useState(
    String(initialSettings.windCautionMax),
  );
  const [precipProbMax, setPrecipProbMax] = useState(
    String(initialSettings.precipProbMax),
  );
  const [defaultLocationName, setDefaultLocationName] = useState(
    initialSettings.defaultLocationName,
  );
  const [defaultLat, setDefaultLat] = useState(
    initialSettings.defaultLat !== null ? String(initialSettings.defaultLat) : "",
  );
  const [defaultLng, setDefaultLng] = useState(
    initialSettings.defaultLng !== null ? String(initialSettings.defaultLng) : "",
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const result = await updateWeatherSettingsAction({
        weatherWindSafeMax: windSafeMax,
        weatherWindCautionMax: windCautionMax,
        weatherPrecipProbMax: precipProbMax,
        defaultLocationName,
        defaultLat: defaultLat.trim() === "" ? null : defaultLat,
        defaultLng: defaultLng.trim() === "" ? null : defaultLng,
      });

      if (!result.ok) {
        setErrorMsg(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success("Uçuş uygunluğu hava eşikleri güncellendi.");
    });
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--info-soft)] text-[var(--info-ink)]">
          <Wind className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Hava Durumu ve Uçuş Eşikleri
          </h2>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Varsayılan rüzgâr ve yağış eşikleri örnek değerlerdir; kullandığınız
            ilaç etiketi ve mevzuat kurallarını esas alarak güncelleyin.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
        {errorMsg ? (
          <div
            role="alert"
            className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
          >
            {errorMsg}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="weather-wind-safe"
              className="text-xs font-semibold text-[var(--text)]"
            >
              Uygun Rüzgâr Üst Sınırı (km/s)
            </label>
            <Input
              id="weather-wind-safe"
              type="number"
              step="0.5"
              min="2"
              max="40"
              value={windSafeMax}
              onChange={(e) => setWindSafeMax(e.target.value)}
              disabled={isPending}
              className="min-h-11 tabular-nums"
            />
            <p className="text-xs text-[var(--text-muted)]">
              Bu değerin altı &ldquo;İlaçlamaya Uygun&rdquo;.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="weather-wind-caution"
              className="text-xs font-semibold text-[var(--text)]"
            >
              Dikkatli Uçuş Üst Sınırı (km/s)
            </label>
            <Input
              id="weather-wind-caution"
              type="number"
              step="0.5"
              min="5"
              max="60"
              value={windCautionMax}
              onChange={(e) => setWindCautionMax(e.target.value)}
              disabled={isPending}
              className="min-h-11 tabular-nums"
            />
            <p className="text-xs text-[var(--text-muted)]">
              Bu değerin üstü &ldquo;Uçuş Riskli&rdquo;.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="weather-precip-max"
              className="text-xs font-semibold text-[var(--text)]"
            >
              Riskli Yağış Olasılığı Eşiği (%)
            </label>
            <Input
              id="weather-precip-max"
              type="number"
              step="5"
              min="5"
              max="100"
              value={precipProbMax}
              onChange={(e) => setPrecipProbMax(e.target.value)}
              disabled={isPending}
              className="min-h-11 tabular-nums"
            />
            <p className="text-xs text-[var(--text-muted)]">
              Bu olasılık veya aktif yağışta uçuş riskli sayılır.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label
              htmlFor="weather-location-name"
              className="text-xs font-semibold text-[var(--text)]"
            >
              Varsayılan İlçe / Merkez Adı
            </label>
            <Input
              id="weather-location-name"
              value={defaultLocationName}
              onChange={(e) => setDefaultLocationName(e.target.value)}
              placeholder="Örn. Konya / Çumra"
              disabled={isPending}
              className="min-h-11"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="weather-default-lat"
              className="text-xs font-semibold text-[var(--text)]"
            >
              Varsayılan Enlem (Lat)
            </label>
            <Input
              id="weather-default-lat"
              value={defaultLat}
              onChange={(e) => setDefaultLat(e.target.value)}
              placeholder="37.8746"
              disabled={isPending}
              className="min-h-11 tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="weather-default-lng"
              className="text-xs font-semibold text-[var(--text)]"
            >
              Varsayılan Boylam (Lng)
            </label>
            <Input
              id="weather-default-lng"
              value={defaultLng}
              onChange={(e) => setDefaultLng(e.target.value)}
              placeholder="32.4932"
              disabled={isPending}
              className="min-h-11 tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[var(--text-muted)]">
            Tarlasında koordinat bulunmayan kayıtlarda bu merkez konumu kullanılır.
          </p>
          <Button type="submit" disabled={isPending} className="min-h-11 gap-2">
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            <span>Eşikleri Kaydet</span>
          </Button>
        </div>
      </form>
    </section>
  );
}
