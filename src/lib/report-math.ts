import Decimal from "decimal.js";
import { toMoney } from "@/lib/finance-math";

export interface BreakdownRawBucket {
  key: string;
  label: string;
  operationCount: number;
  decare: Decimal;
  hours: Decimal;
  revenue: Decimal;
}

export interface ProfitabilityBreakdownRowDTO {
  key: string;
  label: string;
  operationCount: number;
  decare: string;
  hours: string;
  revenue: string;
  allocatedCost: string;
  netProfit: string;
  marginPercent: string;
  revenuePerDecare: string;
  costPerDecare: string;
  revenuePerHour: string;
}

export function safeDivMoney(numerator: Decimal, denominator: Decimal): string {
  if (denominator.lte(0)) return "0.00";
  return numerator
    .div(denominator)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toFixed(2);
}

export function computeMarginPercent(revenue: Decimal, cost: Decimal): string {
  if (revenue.lte(0)) return "0.0";
  return revenue
    .minus(cost)
    .div(revenue)
    .mul(100)
    .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
    .toFixed(1);
}

/**
 * Dönem toplam giderini kırılım satırlarına işlenen dönüm payına göre dağıtır.
 * Yuvarlama farkı en büyük dönümlü satırda dengelenir böylece satır maliyetleri toplamı
 * dönem gideriyle birebir eşleşir.
 */
export function buildProfitabilityBreakdownRows(
  buckets: readonly BreakdownRawBucket[],
  periodExpense: Decimal,
): ProfitabilityBreakdownRowDTO[] {
  const sorted = [...buckets].sort((a, b) => b.revenue.comparedTo(a.revenue));
  const totalDecare = sorted.reduce(
    (acc, b) => acc.plus(b.decare),
    new Decimal(0),
  );

  const costs = sorted.map((b) => {
    if (totalDecare.lte(0) || periodExpense.lte(0)) return toMoney("0");
    return periodExpense
      .mul(b.decare)
      .div(totalDecare)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  });

  if (sorted.length > 0 && totalDecare.gt(0) && periodExpense.gt(0)) {
    const allocatedSum = costs.reduce((acc, c) => acc.plus(c), toMoney("0"));
    const diff = periodExpense.minus(allocatedSum);
    if (!diff.isZero() && costs[0]) {
      costs[0] = costs[0].plus(diff);
    }
  }

  return sorted.map((b, idx) => {
    const allocatedCost = costs[idx] ?? toMoney("0");
    const netProfit = b.revenue
      .minus(allocatedCost)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    return {
      key: b.key,
      label: b.label,
      operationCount: b.operationCount,
      decare: b.decare.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
      hours: b.hours.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
      revenue: b.revenue.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
      allocatedCost: allocatedCost.toFixed(2),
      netProfit: netProfit.toFixed(2),
      marginPercent: computeMarginPercent(b.revenue, allocatedCost),
      revenuePerDecare: safeDivMoney(b.revenue, b.decare),
      costPerDecare: safeDivMoney(allocatedCost, b.decare),
      revenuePerHour: safeDivMoney(b.revenue, b.hours),
    };
  });
}

export function shiftDateRangeByYears(
  startDate: string,
  endDate: string,
  deltaYears: number,
): { startDate: string; endDate: string } {
  const shiftOne = (iso: string): string => {
    const [yStr, mStr, dStr] = iso.split("-");
    const y = Number(yStr) + deltaYears;
    const m = Number(mStr);
    const d = Number(dStr);
    const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const clampedDay = Math.min(d, maxDay);
    return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
  };
  return {
    startDate: shiftOne(startDate),
    endDate: shiftOne(endDate),
  };
}

export function computePercentChange(current: string, previous: string): string | null {
  const prev = new Decimal(previous || "0");
  const cur = new Decimal(current || "0");
  if (prev.eq(0)) return null;
  return cur
    .minus(prev)
    .div(prev.abs())
    .mul(100)
    .toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
    .toFixed(1);
}
