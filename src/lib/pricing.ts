import Decimal from "decimal.js";

const MoneyDecimal = Decimal.clone({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export type PricingModelValue = "PER_DECARE" | "HOURLY" | "HYBRID";
export type VatModeValue = "INCLUDED" | "EXCLUDED";
export type PriceSourceValue =
  | "GENERAL"
  | "CUSTOMER_OVERRIDE"
  | "QUOTE_SNAPSHOT"
  | "CUSTOM"
  | "MANUAL_TOTAL";

export const PRICING_LIMITS = {
  MAX_DURATION_HOURS: "24",
  MAX_TRAVEL_HOURS: "24",
  MAX_DECARE: "100000",
  MAX_RATE: "10000000",
  MAX_EXTRA_FEE: "100000000",
  MAX_VAT_RATE: "100",
} as const;

export const PRICING_MODEL_LABELS: Record<PricingModelValue, string> = {
  PER_DECARE: "Dönüm Bazlı",
  HOURLY: "Saat Bazlı",
  HYBRID: "Hibrit (Dönüm + Saat)",
};

export const VAT_MODE_LABELS: Record<VatModeValue, string> = {
  EXCLUDED: "KDV Hariç",
  INCLUDED: "KDV Dahil",
};

export class PricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingError";
  }
}

const DECIMAL_INPUT_RE = /^[+-]?\d+(?:[.,]\d+)?$/;

export function parseDecimalStrict(raw: string, fieldLabel: string): Decimal {
  const cleaned = raw.trim().replace(/\s+/g, "");
  if (!cleaned || !DECIMAL_INPUT_RE.test(cleaned)) {
    throw new PricingError(`${fieldLabel} geçerli bir sayı olmalıdır.`);
  }
  const normalized = cleaned.replace(",", ".");
  const value = new MoneyDecimal(normalized);
  if (!value.isFinite()) {
    throw new PricingError(`${fieldLabel} geçerli bir sayı olmalıdır.`);
  }
  return value;
}

function parseOptionalDecimal(
  raw: string | null | undefined,
  fieldLabel: string,
): Decimal {
  if (raw === undefined || raw === null || raw.trim() === "") {
    return new MoneyDecimal(0);
  }
  return parseDecimalStrict(raw, fieldLabel);
}

export function roundMoney(value: Decimal): Decimal {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toMoneyString(value: Decimal): string {
  return roundMoney(value).toFixed(2);
}

export interface PricingCalculationInput {
  pricingModel: PricingModelValue;
  sprayedDecare: string;
  durationHours: string;
  travelHours?: string | null;
  billableTravel?: boolean;
  hourlyRate: string;
  decareRate: string;
  vatRate: string;
  vatMode: VatModeValue;
  extraFee?: string | null;
  discount?: string | null;
  totalAmountOverride?: string | null;
}

export function splitTotalByVat(
  totalAmountRaw: string,
  vatRateRaw: string,
): { subtotal: string; vatAmount: string; totalAmount: string } {
  const manualTotal = parseDecimalStrict(totalAmountRaw, "Genel toplam");
  const vatRate = parseDecimalStrict(vatRateRaw, "KDV oranı");
  assertRange(manualTotal, "0", PRICING_LIMITS.MAX_EXTRA_FEE, "Genel toplam");
  assertRange(vatRate, "0", PRICING_LIMITS.MAX_VAT_RATE, "KDV oranı");

  const zero = new MoneyDecimal(0);
  const totalAmount = roundMoney(manualTotal);
  if (vatRate.eq(0)) {
    return {
      subtotal: toMoneyString(totalAmount),
      vatAmount: toMoneyString(zero),
      totalAmount: toMoneyString(totalAmount),
    };
  }
  const vatFactor = vatRate.div(100);
  const subtotal = roundMoney(totalAmount.div(vatFactor.plus(1)));
  const vatAmount = roundMoney(totalAmount.minus(subtotal));
  return {
    subtotal: toMoneyString(subtotal),
    vatAmount: toMoneyString(vatAmount),
    totalAmount: toMoneyString(totalAmount),
  };
}

export interface PricingLineItem {
  code: "DECARE" | "HOURLY" | "TRAVEL" | "EXTRA_FEE" | "DISCOUNT";
  label: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  amount: string;
}

export interface PricingCalculationResult {
  pricingModel: PricingModelValue;
  vatMode: VatModeValue;
  vatRate: string;
  hourlyRate: string;
  decareRate: string;
  billableHours: string;
  decareAmount: string;
  workHoursAmount: string;
  travelHoursAmount: string;
  hourlyAmount: string;
  baseAmount: string;
  extraFee: string;
  discount: string;
  subtotal: string;
  vatAmount: string;
  totalAmount: string;
  lines: PricingLineItem[];
}

function assertRange(
  value: Decimal,
  minStr: string,
  maxStr: string,
  fieldLabel: string,
): void {
  const min = new MoneyDecimal(minStr);
  const max = new MoneyDecimal(maxStr);
  if (value.lt(min)) {
    throw new PricingError(`${fieldLabel} negatif olamaz.`);
  }
  if (value.gt(max)) {
    throw new PricingError(`${fieldLabel} izin verilen üst sınırı aşıyor.`);
  }
}

export function calculateOperationPrice(
  input: PricingCalculationInput,
): PricingCalculationResult {
  const sprayedDecare = parseDecimalStrict(input.sprayedDecare, "İlaçlanan dönüm");
  const durationHours = parseDecimalStrict(input.durationHours, "Çalışma süresi");
  const travelHours = parseOptionalDecimal(input.travelHours, "Yol/hazırlık süresi");
  const billableTravel = Boolean(input.billableTravel);
  const hourlyRate = parseDecimalStrict(input.hourlyRate, "Saatlik birim fiyat");
  const decareRate = parseDecimalStrict(input.decareRate, "Dönüm birim fiyatı");
  const vatRate = parseDecimalStrict(input.vatRate, "KDV oranı");
  const extraFee = parseOptionalDecimal(input.extraFee, "Ekstra ücret");
  const discount = parseOptionalDecimal(input.discount, "İndirim tutarı");

  assertRange(sprayedDecare, "0", PRICING_LIMITS.MAX_DECARE, "İlaçlanan dönüm");
  assertRange(durationHours, "0", PRICING_LIMITS.MAX_DURATION_HOURS, "Çalışma süresi");
  assertRange(travelHours, "0", PRICING_LIMITS.MAX_TRAVEL_HOURS, "Yol/hazırlık süresi");
  assertRange(hourlyRate, "0", PRICING_LIMITS.MAX_RATE, "Saatlik birim fiyat");
  assertRange(decareRate, "0", PRICING_LIMITS.MAX_RATE, "Dönüm birim fiyatı");
  assertRange(vatRate, "0", PRICING_LIMITS.MAX_VAT_RATE, "KDV oranı");
  assertRange(extraFee, "0", PRICING_LIMITS.MAX_EXTRA_FEE, "Ekstra ücret");
  assertRange(discount, "0", PRICING_LIMITS.MAX_EXTRA_FEE, "İndirim tutarı");

  const includesDecare =
    input.pricingModel === "PER_DECARE" || input.pricingModel === "HYBRID";
  const includesHourly =
    input.pricingModel === "HOURLY" || input.pricingModel === "HYBRID";

  if (includesDecare && sprayedDecare.lte(0)) {
    throw new PricingError("Dönüm bazlı veya hibrit modelde dönüm 0'dan büyük olmalıdır.");
  }
  if (includesHourly && durationHours.lte(0)) {
    throw new PricingError("Saat bazlı veya hibrit modelde çalışma süresi 0'dan büyük olmalıdır.");
  }

  const zero = new MoneyDecimal(0);
  const effectiveTravelHours = includesHourly && billableTravel ? travelHours : zero;
  const billableHours = includesHourly
    ? durationHours.plus(effectiveTravelHours)
    : zero;

  const decareAmount = includesDecare
    ? roundMoney(sprayedDecare.times(decareRate))
    : zero;
  const workHoursAmount = includesHourly
    ? roundMoney(durationHours.times(hourlyRate))
    : zero;
  const travelHoursAmount =
    includesHourly && billableTravel && travelHours.gt(0)
      ? roundMoney(travelHours.times(hourlyRate))
      : zero;
  const hourlyAmount = includesHourly
    ? roundMoney(billableHours.times(hourlyRate))
    : zero;

  const baseAmount = roundMoney(decareAmount.plus(hourlyAmount));
  const roundedExtraFee = roundMoney(extraFee);
  const roundedDiscount = roundMoney(discount);

  const preDiscountTotal = roundMoney(baseAmount.plus(roundedExtraFee));
  if (roundedDiscount.gt(preDiscountTotal)) {
    throw new PricingError("İndirim tutarı ara toplamı aşamaz.");
  }

  const netBeforeVatSplit = roundMoney(preDiscountTotal.minus(roundedDiscount));
  const vatFactor = vatRate.div(100);

  let subtotal: Decimal;
  let vatAmount: Decimal;
  let totalAmount: Decimal;

  if (
    input.totalAmountOverride !== undefined &&
    input.totalAmountOverride !== null &&
    input.totalAmountOverride.trim() !== ""
  ) {
    const manualSplit = splitTotalByVat(
      input.totalAmountOverride,
      toMoneyString(vatRate),
    );
    subtotal = new MoneyDecimal(manualSplit.subtotal);
    vatAmount = new MoneyDecimal(manualSplit.vatAmount);
    totalAmount = new MoneyDecimal(manualSplit.totalAmount);
  } else if (input.vatMode === "EXCLUDED") {
    subtotal = netBeforeVatSplit;
    vatAmount = roundMoney(subtotal.times(vatFactor));
    totalAmount = roundMoney(subtotal.plus(vatAmount));
  } else {
    totalAmount = netBeforeVatSplit;
    if (vatRate.eq(0)) {
      subtotal = totalAmount;
      vatAmount = zero;
    } else {
      subtotal = roundMoney(totalAmount.div(vatFactor.plus(1)));
      vatAmount = roundMoney(totalAmount.minus(subtotal));
    }
  }

  const lines: PricingLineItem[] = [];
  if (includesDecare) {
    lines.push({
      code: "DECARE",
      label: "Dönüm İlaçlama",
      quantity: toMoneyString(sprayedDecare),
      unit: "dönüm",
      unitPrice: toMoneyString(decareRate),
      amount: toMoneyString(decareAmount),
    });
  }
  if (includesHourly) {
    lines.push({
      code: "HOURLY",
      label: "Uçuş / Çalışma Süresi",
      quantity: toMoneyString(durationHours),
      unit: "saat",
      unitPrice: toMoneyString(hourlyRate),
      amount: toMoneyString(workHoursAmount),
    });
    if (billableTravel && travelHours.gt(0)) {
      lines.push({
        code: "TRAVEL",
        label: "Yol / Hazırlık Süresi",
        quantity: toMoneyString(travelHours),
        unit: "saat",
        unitPrice: toMoneyString(hourlyRate),
        amount: toMoneyString(travelHoursAmount),
      });
    }
  }
  if (roundedExtraFee.gt(0)) {
    lines.push({
      code: "EXTRA_FEE",
      label: "Ekstra Ücret",
      quantity: "1.00",
      unit: "kalem",
      unitPrice: toMoneyString(roundedExtraFee),
      amount: toMoneyString(roundedExtraFee),
    });
  }
  if (roundedDiscount.gt(0)) {
    lines.push({
      code: "DISCOUNT",
      label: "İndirim",
      quantity: "1.00",
      unit: "kalem",
      unitPrice: `-${toMoneyString(roundedDiscount)}`,
      amount: `-${toMoneyString(roundedDiscount)}`,
    });
  }

  return {
    pricingModel: input.pricingModel,
    vatMode: input.vatMode,
    vatRate: toMoneyString(vatRate),
    hourlyRate: toMoneyString(hourlyRate),
    decareRate: toMoneyString(decareRate),
    billableHours: toMoneyString(billableHours),
    decareAmount: toMoneyString(decareAmount),
    workHoursAmount: toMoneyString(workHoursAmount),
    travelHoursAmount: toMoneyString(travelHoursAmount),
    hourlyAmount: toMoneyString(hourlyAmount),
    baseAmount: toMoneyString(baseAmount),
    extraFee: toMoneyString(roundedExtraFee),
    discount: toMoneyString(roundedDiscount),
    subtotal: toMoneyString(subtotal),
    vatAmount: toMoneyString(vatAmount),
    totalAmount: toMoneyString(totalAmount),
    lines,
  };
}

export interface GeneralPricingConfig {
  hourlyRate: string;
  decareRate: string;
  vatRate: string;
  vatMode: VatModeValue;
}

export interface CustomerOverrideCandidate {
  id: string;
  hourlyRate: string | null;
  decareRate: string | null;
  validFrom: string; // YYYY-MM-DD
  validTo: string | null; // YYYY-MM-DD | null
  createdAt?: string;
}

export interface EffectiveRatesResult {
  hourlyRate: string;
  decareRate: string;
  vatRate: string;
  vatMode: VatModeValue;
  priceSource: "GENERAL" | "CUSTOMER_OVERRIDE";
  overrideId: string | null;
}

/**
 * Hedef tarih (YYYY-MM-DD) icin gecerli musteri ozel fiyatini cozer;
 * yoksa genel fiyat ayarlarina geri doner.
 */
export function resolveEffectiveRates(
  general: GeneralPricingConfig,
  overrides: readonly CustomerOverrideCandidate[],
  targetDate: string,
): EffectiveRatesResult {
  const active = overrides
    .filter((item) => {
      if (item.validFrom > targetDate) return false;
      if (item.validTo !== null && item.validTo < targetDate) return false;
      return item.hourlyRate !== null || item.decareRate !== null;
    })
    .sort((a, b) => {
      if (a.validFrom !== b.validFrom) {
        return b.validFrom.localeCompare(a.validFrom);
      }
      return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    });

  const winner = active[0] ?? null;

  if (!winner) {
    return {
      hourlyRate: toMoneyString(parseDecimalStrict(general.hourlyRate, "Saatlik fiyat")),
      decareRate: toMoneyString(parseDecimalStrict(general.decareRate, "Dönüm fiyatı")),
      vatRate: toMoneyString(parseDecimalStrict(general.vatRate, "KDV oranı")),
      vatMode: general.vatMode,
      priceSource: "GENERAL",
      overrideId: null,
    };
  }

  const hourly =
    winner.hourlyRate !== null
      ? toMoneyString(parseDecimalStrict(winner.hourlyRate, "Özel saatlik fiyat"))
      : toMoneyString(parseDecimalStrict(general.hourlyRate, "Saatlik fiyat"));
  const decare =
    winner.decareRate !== null
      ? toMoneyString(parseDecimalStrict(winner.decareRate, "Özel dönüm fiyatı"))
      : toMoneyString(parseDecimalStrict(general.decareRate, "Dönüm fiyatı"));

  return {
    hourlyRate: hourly,
    decareRate: decare,
    vatRate: toMoneyString(parseDecimalStrict(general.vatRate, "KDV oranı")),
    vatMode: general.vatMode,
    priceSource: "CUSTOMER_OVERRIDE",
    overrideId: winner.id,
  };
}
