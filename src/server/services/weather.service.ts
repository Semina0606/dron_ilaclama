import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  buildForecastFromOpenMeteoPayload,
  buildWeatherGridKey,
  resolveFallbackCoordinates,
  WEATHER_CACHE_TTL_MS,
  type RawOpenMeteoHourlyPayload,
  type WeatherForecastDTO,
  type WeatherThresholds,
} from "@/lib/weather";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import { logger } from "@/server/services/logger";

export interface WeatherSettingsDTO extends WeatherThresholds {
  defaultLocationName: string;
  defaultLat: number | null;
  defaultLng: number | null;
}

export async function getWeatherSettings(): Promise<WeatherSettingsDTO> {
  const profile = await getOrCreateBusinessProfile();
  return {
    windSafeMax: Number(profile.weatherWindSafeMax),
    windCautionMax: Number(profile.weatherWindCautionMax),
    precipProbMax: profile.weatherPrecipProbMax,
    defaultLocationName: profile.defaultLocationName,
    defaultLat: profile.defaultLat !== null ? Number(profile.defaultLat) : null,
    defaultLng: profile.defaultLng !== null ? Number(profile.defaultLng) : null,
  };
}

function buildOpenMeteoUrl(lat: number, lng: number): string {
  const apiKey = process.env.OPEN_METEO_API_KEY?.trim() || undefined;
  const baseUrl =
    process.env.OPEN_METEO_BASE_URL?.trim() ||
    (apiKey
      ? "https://customer-api.open-meteo.com/v1/forecast"
      : "https://api.open-meteo.com/v1/forecast");

  const url = new URL(baseUrl);
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lng.toFixed(4));
  url.searchParams.set(
    "hourly",
    "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation_probability,precipitation",
  );
  url.searchParams.set("wind_speed_unit", "kmh");
  url.searchParams.set("timezone", "Europe/Istanbul");
  url.searchParams.set("forecast_days", "3");
  if (apiKey) {
    url.searchParams.set("apikey", apiKey);
  }
  return url.toString();
}

export async function getWeatherForecastForCoords(params: {
  lat: number;
  lng: number;
  locationLabel: string;
  thresholds?: WeatherThresholds;
  forceRefresh?: boolean;
  now?: Date;
  fetcher?: typeof fetch;
}): Promise<WeatherForecastDTO | null> {
  const now = params.now ?? new Date();
  const thresholds = params.thresholds ?? (await getWeatherSettings());
  const gridKey = buildWeatherGridKey(params.lat, params.lng);

  const cached = await db.weatherCache
    .findUnique({ where: { gridKey } })
    .catch(() => null);

  if (
    cached &&
    !params.forceRefresh &&
    now.getTime() - cached.fetchedAt.getTime() < WEATHER_CACHE_TTL_MS
  ) {
    return buildForecastFromOpenMeteoPayload({
      payload: cached.payload as RawOpenMeteoHourlyPayload,
      gridKey,
      lat: params.lat,
      lng: params.lng,
      locationLabel: params.locationLabel,
      fetchedAt: cached.fetchedAt,
      isStale: false,
      staleWarning: null,
      thresholds,
      now,
    });
  }

  const fetchImpl = params.fetcher ?? fetch;
  try {
    const response = await fetchImpl(buildOpenMeteoUrl(params.lat, params.lng), {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const payload = (await response.json()) as RawOpenMeteoHourlyPayload;
    const forecast = buildForecastFromOpenMeteoPayload({
      payload,
      gridKey,
      lat: params.lat,
      lng: params.lng,
      locationLabel: params.locationLabel,
      fetchedAt: now,
      isStale: false,
      staleWarning: null,
      thresholds,
      now,
    });
    if (!forecast) {
      throw new Error("Open-Meteo yanıtında saatlik tahmin bulunamadı.");
    }

    await db.weatherCache
      .upsert({
        where: { gridKey },
        update: {
          lat: new Prisma.Decimal(params.lat.toFixed(6)),
          lng: new Prisma.Decimal(params.lng.toFixed(6)),
          fetchedAt: now,
          payload: payload as Prisma.InputJsonValue,
        },
        create: {
          gridKey,
          lat: new Prisma.Decimal(params.lat.toFixed(6)),
          lng: new Prisma.Decimal(params.lng.toFixed(6)),
          fetchedAt: now,
          payload: payload as Prisma.InputJsonValue,
        },
      })
      .catch(() => undefined);

    return forecast;
  } catch (err) {
    logger.warn(
      { gridKey, errMessage: err instanceof Error ? err.message : String(err) },
      "Open-Meteo isteği başarısız oldu; önbellek yedeğine dönülüyor.",
    );

    if (cached) {
      return buildForecastFromOpenMeteoPayload({
        payload: cached.payload as RawOpenMeteoHourlyPayload,
        gridKey,
        lat: params.lat,
        lng: params.lng,
        locationLabel: params.locationLabel,
        fetchedAt: cached.fetchedAt,
        isStale: true,
        staleWarning:
          "Hava servisi şu an yanıt vermiyor; son başarılı veri gösteriliyor (güncel olmayabilir).",
        thresholds,
        now,
      });
    }
    return null;
  }
}

export async function getWeatherForFieldOrDefault(params?: {
  fieldId?: string | null;
  now?: Date;
  fetcher?: typeof fetch;
}): Promise<WeatherForecastDTO | null> {
  const settings = await getWeatherSettings();
  let fieldLat: number | null = null;
  let fieldLng: number | null = null;
  let fieldLocationLabel: string | null = null;
  let regionText: string | null = null;

  if (params?.fieldId) {
    const field = await db.field.findFirst({
      where: { id: params.fieldId, deletedAt: null },
      select: {
        name: true,
        locationText: true,
        lat: true,
        lng: true,
        customer: { select: { region: true } },
      },
    });
    if (field) {
      fieldLat = field.lat !== null ? Number(field.lat) : null;
      fieldLng = field.lng !== null ? Number(field.lng) : null;
      fieldLocationLabel = field.locationText || field.name;
      regionText = field.customer.region;
    }
  }

  const coords = resolveFallbackCoordinates({
    fieldLat,
    fieldLng,
    fieldLocationLabel,
    regionText,
    businessLat: settings.defaultLat,
    businessLng: settings.defaultLng,
    businessLocationName: settings.defaultLocationName,
  });

  return getWeatherForecastForCoords({
    lat: coords.lat,
    lng: coords.lng,
    locationLabel: coords.locationLabel,
    thresholds: settings,
    now: params?.now,
    fetcher: params?.fetcher,
  });
}
