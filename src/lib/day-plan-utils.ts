import Decimal from "decimal.js";

export interface RouteStopLocation {
  lat: string | null;
  lng: string | null;
  locationText: string;
  region?: string;
}

export interface CropFollowUpTemplate {
  cropType: string;
  days: number;
}

/**
 * API anahtarı gerektirmeyen çok duraklı Google Maps rota bağlantısı üretir.
 * Örnek: https://www.google.com/maps/dir/lat1,lng1/lat2,lng2/...
 */
export function buildGoogleMapsDirectionsUrl(
  stops: readonly RouteStopLocation[],
): string | null {
  const destinations: string[] = [];

  for (const stop of stops) {
    if (stop.lat && stop.lng) {
      destinations.push(`${stop.lat},${stop.lng}`);
    } else if (stop.locationText.trim()) {
      destinations.push(stop.locationText.trim());
    } else if (stop.region?.trim()) {
      destinations.push(stop.region.trim());
    }
  }

  if (destinations.length === 0) return null;

  const encoded = destinations.map((d) => encodeURIComponent(d)).join("/");
  return `https://www.google.com/maps/dir/${encoded}`;
}

export function buildSingleStopMapUrl(stop: RouteStopLocation): string | null {
  if (stop.lat && stop.lng) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${stop.lat},${stop.lng}`)}`;
  }
  const query = stop.locationText.trim() || stop.region?.trim() || "";
  if (!query) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
}

export interface DayPlanCapacityEvaluation {
  stopCount: number;
  dailyCapacity: number;
  totalDecare: string;
  totalEstimatedHours: string;
  dailyMaxHours: string;
  exceedsStopCapacity: boolean;
  exceedsHourCapacity: boolean;
  hasWarning: boolean;
  warningMessages: string[];
}

export function estimateHoursFromDecare(decareStr: string): string {
  const dec = new Decimal(decareStr || "0");
  // Ortalama dron saha hızı ~40 dönüm/saat, min 0.50 saat
  if (dec.lte(0)) return "0.50";
  const est = Decimal.max(new Decimal("0.5"), dec.div(40));
  return est.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function evaluateDayPlanCapacity(params: {
  stops: ReadonlyArray<{ estimatedDecare: string; estimatedHours: string | null }>;
  dailyCapacity: number;
  dailyMaxHours: string;
}): DayPlanCapacityEvaluation {
  let decareSum = new Decimal(0);
  let hoursSum = new Decimal(0);

  for (const s of params.stops) {
    decareSum = decareSum.plus(new Decimal(s.estimatedDecare || "0"));
    const h = s.estimatedHours
      ? new Decimal(s.estimatedHours)
      : new Decimal(estimateHoursFromDecare(s.estimatedDecare));
    hoursSum = hoursSum.plus(h);
  }

  const maxHours = new Decimal(params.dailyMaxHours || "8");
  const stopCount = params.stops.length;
  const exceedsStopCapacity =
    params.dailyCapacity > 0 && stopCount > params.dailyCapacity;
  const exceedsHourCapacity = maxHours.gt(0) && hoursSum.gt(maxHours);

  const warningMessages: string[] = [];
  if (exceedsStopCapacity) {
    warningMessages.push(
      `Günlük durak kapasitesi aşıldı (${stopCount} / ${params.dailyCapacity} iş).`,
    );
  }
  if (exceedsHourCapacity) {
    warningMessages.push(
      `Tahmini çalışma süresi günlük sınırı aşıyor (${hoursSum.toFixed(2)} / ${maxHours.toFixed(2)} saat).`,
    );
  }

  return {
    stopCount,
    dailyCapacity: params.dailyCapacity,
    totalDecare: decareSum.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
    totalEstimatedHours: hoursSum
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      .toFixed(2),
    dailyMaxHours: maxHours.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
    exceedsStopCapacity,
    exceedsHourCapacity,
    hasWarning: exceedsStopCapacity || exceedsHourCapacity,
    warningMessages,
  };
}

export function parseCropFollowUpTemplates(raw: unknown): CropFollowUpTemplate[] {
  if (!Array.isArray(raw)) return [];
  const result: CropFollowUpTemplate[] = [];
  for (const item of raw) {
    if (
      item &&
      typeof item === "object" &&
      "cropType" in item &&
      "days" in item &&
      typeof (item as { cropType: unknown }).cropType === "string" &&
      typeof (item as { days: unknown }).days === "number"
    ) {
      const cropType = (item as { cropType: string }).cropType.trim();
      const days = Math.floor((item as { days: number }).days);
      if (cropType && days >= 1 && days <= 365) {
        result.push({ cropType, days });
      }
    }
  }
  return result;
}

export function resolveCropFollowUpDays(
  cropType: string,
  templates: readonly CropFollowUpTemplate[],
): number | null {
  const normalized = cropType.trim().toLocaleLowerCase("tr-TR");
  if (!normalized) return null;
  const match = templates.find(
    (t) => t.cropType.trim().toLocaleLowerCase("tr-TR") === normalized,
  );
  return match ? match.days : null;
}
