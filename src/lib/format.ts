const TR_CURRENCY_FORMATTER = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const DECIMAL_STR_RE = /^[+-]?\d+(?:[.,]\d+)?$/;

/**
 * Para degerini string olarak alir (Number aritmetigi yapmadan)
 * ve tr-TR para birimi bicimine (or. "1.250,00 ₺") donusturur.
 */
export function formatMoneyTR(rawAmount: string): string {
  const cleaned = rawAmount.trim().replace(/\s+/g, "");
  if (!DECIMAL_STR_RE.test(cleaned)) {
    return TR_CURRENCY_FORMATTER.format(0);
  }

  const normalized = cleaned.replace(",", ".");
  const negative = normalized.startsWith("-");
  const unsigned = normalized.replace(/^[+-]/, "");
  const [intPartRaw, fracPartRaw = ""] = unsigned.split(".");

  const fracPadded = (fracPartRaw + "00").slice(0, 3);
  const carry = Number(fracPadded[2]) >= 5 ? 1 : 0;
  let cents = Number(fracPadded.slice(0, 2)) + carry;
  let intBig = BigInt(intPartRaw || "0");

  if (cents >= 100) {
    intBig += BigInt(1);
    cents -= 100;
  }

  const intFormatted = intBig
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fracFormatted = String(cents).padStart(2, "0");
  const sign = negative && (intBig > BigInt(0) || cents > 0) ? "-" : "";

  return `${sign}${intFormatted},${fracFormatted} ₺`;
}

/**
 * Turkiye telefon numarasini "+905xxxxxxxxx" bicimine normalize eder.
 * Gecersizse null doner.
 */
export function normalizePhoneTR(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("5")) {
    return `+90${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("05")) {
    return `+9${digits}`;
  }
  if (digits.length === 12 && digits.startsWith("905")) {
    return `+${digits}`;
  }
  return null;
}

/**
 * Saklanan "+905xxxxxxxxx" veya ham numarayi "0 5xx xxx xx xx" biciminde gosterir.
 */
export function formatPhoneTR(raw: string): string {
  const normalized = normalizePhoneTR(raw);
  if (!normalized) {
    return raw;
  }
  const local = normalized.slice(3); // 5xxxxxxxxx (10 hane)
  return `0 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6, 8)} ${local.slice(8, 10)}`;
}

/**
 * Komut paleti / log / onizleme icin telefonu maskeler: "0 532 *** ** 41"
 */
export function maskPhoneTR(raw: string): string {
  const normalized = normalizePhoneTR(raw);
  if (!normalized) {
    return "***";
  }
  const local = normalized.slice(3);
  return `0 ${local.slice(0, 3)} *** ** ${local.slice(8, 10)}`;
}

/**
 * Europe/Istanbul saat dilimine gore Turkce selamlama doner.
 */
export function getIstanbulGreeting(now: Date = new Date()): string {
  const hourStr = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const hour = Number.parseInt(hourStr, 10);

  if (Number.isNaN(hour) || (hour >= 5 && hour < 12)) {
    return "Günaydın";
  }
  if (hour >= 12 && hour < 18) {
    return "İyi günler";
  }
  return "İyi akşamlar";
}

/**
 * Ad soyaddan en fazla 2 harfli avatar kisaltmasi uretir.
 */
export function getInitialsTR(nameOrEmail: string): string {
  const trimmed = nameOrEmail.trim();
  if (!trimmed) return "DR";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0] ?? "";
    const last = parts[parts.length - 1] ?? "";
    return `${first.charAt(0)}${last.charAt(0)}`.toLocaleUpperCase("tr-TR");
  }
  return trimmed.slice(0, 2).toLocaleUpperCase("tr-TR");
}
