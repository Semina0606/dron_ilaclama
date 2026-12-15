export type FlightSuitabilityLevel = "SUITABLE" | "CAUTION" | "RISKY";

export interface WeatherThresholds {
  windSafeMax: number;
  windCautionMax: number;
  precipProbMax: number;
}

export const DEFAULT_WEATHER_THRESHOLDS: WeatherThresholds = {
  windSafeMax: 12,
  windCautionMax: 18,
  precipProbMax: 30,
};

export interface WeatherSuitabilityMeta {
  level: FlightSuitabilityLevel;
  label: string;
  shortLabel: string;
  badgeVariant: "flight-ok" | "flight-caution" | "flight-risk";
  reason: string;
}

export interface HourlyWeatherPoint {
  time: string;
  date: string;
  hourLabel: string;
  windKmh: number;
  tempC: number;
  humidity: number;
  precipProbability: number;
  precipMm: number;
  suitability: FlightSuitabilityLevel;
}

export interface DailyWeatherSummary {
  date: string;
  maxWindKmh: number;
  maxPrecipProbability: number;
  totalPrecipMm: number;
  avgTempC: number;
  suitability: FlightSuitabilityLevel;
}

export interface WeatherForecastDTO {
  gridKey: string;
  lat: number;
  lng: number;
  locationLabel: string;
  fetchedAt: string;
  isStale: boolean;
  staleWarning: string | null;
  attribution: "Weather data by Open-Meteo.com";
  thresholds: WeatherThresholds;
  current: HourlyWeatherPoint;
  hourly: HourlyWeatherPoint[];
  dailySummary: DailyWeatherSummary[];
}

export interface RawOpenMeteoHourlyPayload {
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    relative_humidity_2m?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    precipitation_probability?: Array<number | null>;
    precipitation?: Array<number | null>;
  };
}

export const WEATHER_CACHE_TTL_MS = 60 * 60 * 1000;
export const OPEN_METEO_ATTRIBUTION = "Weather data by Open-Meteo.com" as const;

const TURKEY_REGION_COORDS: ReadonlyArray<{
  keywords: string[];
  lat: number;
  lng: number;
  label: string;
}> = [
  { keywords: ["konya", "karapinar", "eregli", "cumra", "cihanbeyli", "polatli"], lat: 37.8746, lng: 32.4932, label: "Konya" },
  { keywords: ["adana", "ceyhan", "cukurova", "kozan", "yuregir"], lat: 37.0, lng: 35.3213, label: "Adana" },
  { keywords: ["sanliurfa", "urfa", "harran", "viransehir", "siverek", "akcakale"], lat: 37.1674, lng: 38.7955, label: "Şanlıurfa" },
  { keywords: ["eskisehir", "alpu", "mahmudiye", "sivrihisar"], lat: 39.7767, lng: 30.5206, label: "Eskişehir" },
  { keywords: ["tekirdag", "corlu", "hayrabolu", "malkara", "luleburgaz"], lat: 40.9781, lng: 27.5117, label: "Tekirdağ" },
  { keywords: ["edirne", "kesan", "uzunkopru", "ipsala"], lat: 41.6772, lng: 26.5557, label: "Edirne" },
  { keywords: ["bursa", "karacabey", "mustafakemalpasa", "inegol", "yenisehir"], lat: 40.1885, lng: 29.061, label: "Bursa" },
  { keywords: ["manisa", "akhisar", "salihli", "turgutlu", "alasehir"], lat: 38.6191, lng: 27.4289, label: "Manisa" },
  { keywords: ["izmir", "odemis", "torbali", "menemen", "bergama", "tire"], lat: 38.4237, lng: 27.1428, label: "İzmir" },
  { keywords: ["aydin", "soke", "nazilli", "cine"], lat: 37.856, lng: 27.8416, label: "Aydın" },
  { keywords: ["antalya", "serik", "manavgat", "kumluca", "elmali"], lat: 36.8969, lng: 30.7133, label: "Antalya" },
  { keywords: ["mersin", "tarsus", "silifke", "anamur"], lat: 36.8121, lng: 34.6415, label: "Mersin" },
  { keywords: ["samsun", "bafra", "carsamba", "vezirkopru"], lat: 41.2867, lng: 36.33, label: "Samsun" },
  { keywords: ["ankara", "haymana", "bala", "sereflikochisar", "beypazari"], lat: 39.9334, lng: 32.8597, label: "Ankara" },
  { keywords: ["diyarbakir", "bismil", "silvan", "cermik"], lat: 37.9144, lng: 40.2306, label: "Diyarbakır" },
  { keywords: ["kayseri", "develi", "yahyali", "bunyan"], lat: 38.7312, lng: 35.4787, label: "Kayseri" },
  { keywords: ["yozgat", "sorgun", "yerkoy", "bogazliyan"], lat: 39.8181, lng: 34.8147, label: "Yozgat" },
  { keywords: ["corum", "sungurlu", "alaca", "iskilip"], lat: 40.5506, lng: 34.9556, label: "Çorum" },
  { keywords: ["balikesir", "bandirma", "gonen", "susurluk"], lat: 39.6484, lng: 27.8826, label: "Balıkesir" },
  { keywords: ["hatay", "reyhanli", "kirikhan", "antakya"], lat: 36.2023, lng: 36.1613, label: "Hatay" },
];

const DEFAULT_FALLBACK_COORD = {
  lat: 37.8746,
  lng: 32.4932,
  label: "Konya (Varsayılan)",
};

function normalizeTrAscii(input: string): string {
  return input
    .toLowerCase()
    .replaceAll("ş", "s")
    .replaceAll("ğ", "g")
    .replaceAll("ı", "i")
    .replaceAll("İ", "i")
    .replaceAll("ö", "o")
    .replaceAll("ü", "u")
    .replaceAll("ç", "c");
}

export function buildWeatherGridKey(lat: number, lng: number): string {
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

export function resolveFallbackCoordinates(params: {
  fieldLat?: number | null;
  fieldLng?: number | null;
  fieldLocationLabel?: string | null;
  regionText?: string | null;
  businessLat?: number | null;
  businessLng?: number | null;
  businessLocationName?: string | null;
}): { lat: number; lng: number; locationLabel: string } {
  if (
    typeof params.fieldLat === "number" &&
    typeof params.fieldLng === "number" &&
    Number.isFinite(params.fieldLat) &&
    Number.isFinite(params.fieldLng)
  ) {
    return {
      lat: params.fieldLat,
      lng: params.fieldLng,
      locationLabel:
        params.fieldLocationLabel?.trim() ||
        `${params.fieldLat.toFixed(3)}, ${params.fieldLng.toFixed(3)}`,
    };
  }

  const candidateText = normalizeTrAscii(
    `${params.fieldLocationLabel ?? ""} ${params.regionText ?? ""}`.trim(),
  );
  if (candidateText) {
    const matched = TURKEY_REGION_COORDS.find((item) =>
      item.keywords.some((kw) => candidateText.includes(kw)),
    );
    if (matched) {
      return {
        lat: matched.lat,
        lng: matched.lng,
        locationLabel: `${matched.label} (İlçe/Bölge Merkezi)`,
      };
    }
  }

  if (
    typeof params.businessLat === "number" &&
    typeof params.businessLng === "number" &&
    Number.isFinite(params.businessLat) &&
    Number.isFinite(params.businessLng)
  ) {
    return {
      lat: params.businessLat,
      lng: params.businessLng,
      locationLabel:
        params.businessLocationName?.trim() || "İşletme Merkez Konumu",
    };
  }

  return {
    lat: DEFAULT_FALLBACK_COORD.lat,
    lng: DEFAULT_FALLBACK_COORD.lng,
    locationLabel:
      params.businessLocationName?.trim() || DEFAULT_FALLBACK_COORD.label,
  };
}

export function evaluateFlightSuitability(params: {
  windKmh: number;
  precipProbability: number;
  precipMm: number;
  thresholds?: WeatherThresholds;
}): WeatherSuitabilityMeta {
  const t = params.thresholds ?? DEFAULT_WEATHER_THRESHOLDS;
  const wind = Number.isFinite(params.windKmh) ? Math.max(0, params.windKmh) : 0;
  const prob = Number.isFinite(params.precipProbability)
    ? Math.max(0, params.precipProbability)
    : 0;
  const rain = Number.isFinite(params.precipMm) ? Math.max(0, params.precipMm) : 0;

  if (rain > 0 || prob >= t.precipProbMax) {
    return {
      level: "RISKY",
      label: "Uçuş Riskli / Sürüklenme Riski",
      shortLabel: "Uçuş Riskli",
      badgeVariant: "flight-risk",
      reason:
        rain > 0
          ? `Yağış bekleniyor (${rain.toFixed(1)} mm).`
          : `Yağış olasılığı yüksek (%${Math.round(prob)} ≥ %${t.precipProbMax}).`,
    };
  }

  if (wind > t.windCautionMax) {
    return {
      level: "RISKY",
      label: "Uçuş Riskli / Sürüklenme Riski",
      shortLabel: "Uçuş Riskli",
      badgeVariant: "flight-risk",
      reason: `Rüzgâr ${wind.toFixed(1)} km/s (${t.windCautionMax} km/s eşiği üzerinde).`,
    };
  }

  if (wind >= t.windSafeMax) {
    return {
      level: "CAUTION",
      label: "Dikkatli Uçuş",
      shortLabel: "Dikkatli Uçuş",
      badgeVariant: "flight-caution",
      reason: `Rüzgâr ${wind.toFixed(1)} km/s (${t.windSafeMax}–${t.windCautionMax} km/s aralığında).`,
    };
  }

  return {
    level: "SUITABLE",
    label: "İlaçlamaya Uygun",
    shortLabel: "Uygun",
    badgeVariant: "flight-ok",
    reason: `Rüzgâr ${wind.toFixed(1)} km/s, yağış riski düşük.`,
  };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function buildForecastFromOpenMeteoPayload(params: {
  payload: RawOpenMeteoHourlyPayload;
  gridKey: string;
  lat: number;
  lng: number;
  locationLabel: string;
  fetchedAt: Date;
  isStale: boolean;
  staleWarning: string | null;
  thresholds: WeatherThresholds;
  now?: Date;
}): WeatherForecastDTO | null {
  const times = params.payload.hourly?.time;
  if (!Array.isArray(times) || times.length === 0) {
    return null;
  }

  const winds = params.payload.hourly?.wind_speed_10m ?? [];
  const temps = params.payload.hourly?.temperature_2m ?? [];
  const humidities = params.payload.hourly?.relative_humidity_2m ?? [];
  const precipProbs = params.payload.hourly?.precipitation_probability ?? [];
  const precips = params.payload.hourly?.precipitation ?? [];

  const allPoints: HourlyWeatherPoint[] = times.map((timeStr, idx) => {
    const datePart = timeStr.slice(0, 10);
    const hourLabel = timeStr.slice(11, 16) || "00:00";
    const windKmh = round1(Number(winds[idx] ?? 0));
    const tempC = round1(Number(temps[idx] ?? 0));
    const humidity = Math.round(Number(humidities[idx] ?? 0));
    const precipProbability = Math.round(Number(precipProbs[idx] ?? 0));
    const precipMm = round1(Number(precips[idx] ?? 0));
    const suitability = evaluateFlightSuitability({
      windKmh,
      precipProbability,
      precipMm,
      thresholds: params.thresholds,
    }).level;

    return {
      time: timeStr,
      date: datePart,
      hourLabel,
      windKmh,
      tempC,
      humidity,
      precipProbability,
      precipMm,
      suitability,
    };
  });

  // Select current hour in Europe/Istanbul
  const now = params.now ?? new Date();
  const istanbulParts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const currentPrefix = istanbulParts.replace(" ", "T").slice(0, 13);
  const currentIdx = Math.max(
    0,
    allPoints.findIndex((p) => p.time.startsWith(currentPrefix)),
  );
  const current = allPoints[currentIdx] ?? allPoints[0];
  if (!current) {
    return null;
  }
  const hourly = allPoints.slice(currentIdx, currentIdx + 24);

  // Group into daily summaries (daytime spraying hours 06:00-19:00 prioritized)
  const dayMap = new Map<string, HourlyWeatherPoint[]>();
  for (const pt of allPoints) {
    const list = dayMap.get(pt.date) ?? [];
    list.push(pt);
    dayMap.set(pt.date, list);
  }

  const dailySummary: DailyWeatherSummary[] = [];
  for (const [date, pts] of dayMap.entries()) {
    const daytime = pts.filter((p) => {
      const h = Number(p.hourLabel.slice(0, 2));
      return h >= 6 && h <= 19;
    });
    const sample = daytime.length > 0 ? daytime : pts;
    const maxWindKmh = round1(Math.max(...sample.map((p) => p.windKmh)));
    const maxPrecipProbability = Math.max(
      ...sample.map((p) => p.precipProbability),
    );
    const totalPrecipMm = round1(
      sample.reduce((sum, p) => sum + p.precipMm, 0),
    );
    const avgTempC = round1(
      sample.reduce((sum, p) => sum + p.tempC, 0) / sample.length,
    );
    const suitability = evaluateFlightSuitability({
      windKmh: maxWindKmh,
      precipProbability: maxPrecipProbability,
      precipMm: totalPrecipMm,
      thresholds: params.thresholds,
    }).level;

    dailySummary.push({
      date,
      maxWindKmh,
      maxPrecipProbability,
      totalPrecipMm,
      avgTempC,
      suitability,
    });
  }

  return {
    gridKey: params.gridKey,
    lat: params.lat,
    lng: params.lng,
    locationLabel: params.locationLabel,
    fetchedAt: params.fetchedAt.toISOString(),
    isStale: params.isStale,
    staleWarning: params.staleWarning,
    attribution: OPEN_METEO_ATTRIBUTION,
    thresholds: params.thresholds,
    current,
    hourly,
    dailySummary,
  };
}
