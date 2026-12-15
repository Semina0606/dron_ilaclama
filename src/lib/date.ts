const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const ISTANBUL_TZ = "Europe/Istanbul";

export type AppointmentTimeSlotKey = "MORNING" | "NOON" | "AFTERNOON";

export const TIME_SLOTS = ["MORNING", "NOON", "AFTERNOON"] as const;

export const TIME_SLOT_CONFIG: Record<
  AppointmentTimeSlotKey,
  {
    label: string;
    rangeLabel: string;
    startHour: number;
    endHour: number;
  }
> = {
  MORNING: {
    label: "Sabah",
    rangeLabel: "07:00 – 11:00",
    startHour: 7,
    endHour: 11,
  },
  NOON: {
    label: "Öğle",
    rangeLabel: "11:30 – 15:30",
    startHour: 11,
    endHour: 15,
  },
  AFTERNOON: {
    label: "Öğleden Sonra",
    rangeLabel: "16:00 – 20:00",
    startHour: 16,
    endHour: 20,
  },
};

/**
 * "YYYY-MM-DD" metnini PostgreSQL @db.Date uyumlu UTC gece yarisi Date'e cevirir.
 */
export function parseDateOnly(dateStr: string): Date {
  const match = DATE_ONLY_RE.exec(dateStr.trim());
  if (!match) {
    throw new Error("Geçersiz tarih formatı (YYYY-AA-GG bekleniyor).");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("Geçersiz takvim tarihi.");
  }
  return date;
}

/**
 * Date (@db.Date) nesnesini "YYYY-MM-DD" dizesine cevirir.
 */
export function toDateOnlyString(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysDateOnly(dateStr: string, days: number): string {
  const d = parseDateOnly(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return toDateOnlyString(d);
}

/**
 * Europe/Istanbul saat dilimine gore "bugun" tarihini "YYYY-MM-DD" olarak doner.
 */
export function getIstanbulTodayString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ISTANBUL_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

/**
 * "YYYY-MM-DD" veya Date degerini "gg.aa.yyyy" (tr-TR) bicimine cevirir.
 */
export function formatDateTR(input: Date | string): string {
  const iso = typeof input === "string" ? input : toDateOnlyString(input);
  const match = DATE_ONLY_RE.exec(iso);
  if (!match) {
    return iso;
  }
  return `${match[3]}.${match[2]}.${match[1]}`;
}

/**
 * Anlik zaman damgasini Europe/Istanbul saat diliminde "gg.aa.yyyy SS:dd" biciminde doner.
 */
export function formatDateTimeTR(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: ISTANBUL_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/**
 * "YYYY-MM-DD" tarihinin haftanin gunu indeksini doner (0 = Pazar .. 6 = Cumartesi).
 */
export function getDayOfWeekFromDateOnly(dateStr: string): number {
  return parseDateOnly(dateStr).getUTCDay();
}

/**
 * Randevu gunu + zaman diliminin Europe/Istanbul (UTC+3) baslangic anini UTC Date olarak doner.
 */
export function getAppointmentStartUtc(
  dateOnly: Date | string,
  timeSlot: AppointmentTimeSlotKey,
): Date {
  const iso = typeof dateOnly === "string" ? dateOnly : toDateOnlyString(dateOnly);
  const match = DATE_ONLY_RE.exec(iso);
  if (!match) {
    throw new Error("Geçersiz randevu tarihi.");
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const startHourTr = TIME_SLOT_CONFIG[timeSlot].startHour;
  // Turkiye kalici UTC+3 saat dilimindedir.
  return new Date(Date.UTC(year, month - 1, day, startHourTr - 3, 0, 0));
}

/**
 * Musteri portalindan iptal/erteleme icin en az X saat oncesi kuralini kontrol eder.
 */
export function canCustomerModifyAppointment(params: {
  date: Date | string;
  timeSlot: AppointmentTimeSlotKey;
  cutoffHours: number;
  now?: Date;
}): boolean {
  const startUtc = getAppointmentStartUtc(params.date, params.timeSlot);
  const now = params.now ?? new Date();
  const diffMs = startUtc.getTime() - now.getTime();
  return diffMs >= params.cutoffHours * 60 * 60 * 1000;
}

/**
 * Donum degerini 2 ondalikli tr-TR biciminde gosterir (or. "45,50 dönüm").
 */
export function formatDecareTR(raw: string | number): string {
  const str = String(raw).trim().replace(",", ".");
  const num = Number.parseFloat(str);
  if (!Number.isFinite(num)) {
    return "0,00";
  }
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}
