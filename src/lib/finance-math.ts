import Decimal from "decimal.js";
import type { DerivedReceivableStatus } from "@/lib/finance-constants";
import { parseDateOnly } from "@/lib/date";

const MoneyDecimal = Decimal.clone({
  precision: 24,
  rounding: Decimal.ROUND_HALF_UP,
});

export function toMoney(value: string | Decimal): Decimal {
  const raw = typeof value === "string" ? value.trim().replace(",", ".") : value;
  const d = new MoneyDecimal(raw);
  if (!d.isFinite()) {
    throw new Error("Geçersiz tutar değeri.");
  }
  return d.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function moneyFixed(value: string | Decimal): string {
  return toMoney(value).toFixed(2);
}

export function sumMoney(values: ReadonlyArray<string | Decimal>): Decimal {
  return values.reduce<Decimal>(
    (acc, cur) => acc.plus(toMoney(cur)),
    new MoneyDecimal(0),
  );
}

export function computeProfitSummary(
  income: string | Decimal,
  expense: string | Decimal,
): {
  income: string;
  expense: string;
  net: string;
  marginPercent: string;
} {
  const inc = toMoney(income);
  const exp = toMoney(expense);
  const net = inc.minus(exp).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const margin = inc.gt(0)
    ? net.div(inc).times(100).toDecimalPlaces(1, Decimal.ROUND_HALF_UP)
    : new MoneyDecimal(0);

  return {
    income: inc.toFixed(2),
    expense: exp.toFixed(2),
    net: net.toFixed(2),
    marginPercent: margin.toFixed(1),
  };
}

export function diffDaysDateOnly(
  laterDateStr: string,
  earlierDateStr: string,
): number {
  const a = parseDateOnly(laterDateStr).getTime();
  const b = parseDateOnly(earlierDateStr).getTime();
  return Math.floor((a - b) / (24 * 60 * 60 * 1000));
}

export interface ReceivableStatusInput {
  totalAmount: string | Decimal;
  paidAmount: string | Decimal;
  dueType: "FIXED" | "AT_HARVEST" | "ON_DELIVERY";
  dueDate: string | null;
  todayStr: string;
}

export interface DerivedReceivableInfo {
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  status: DerivedReceivableStatus;
  overdueDays: number;
}

export function deriveReceivableInfo(
  input: ReceivableStatusInput,
): DerivedReceivableInfo {
  const total = toMoney(input.totalAmount);
  const paid = toMoney(input.paidAmount);
  const remaining = Decimal.max(
    new MoneyDecimal(0),
    total.minus(paid).toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
  );

  if (remaining.lte(0)) {
    return {
      totalAmount: total.toFixed(2),
      paidAmount: paid.toFixed(2),
      remainingAmount: "0.00",
      status: "PAID",
      overdueDays: 0,
    };
  }

  if (input.dueType === "AT_HARVEST" && !input.dueDate) {
    return {
      totalAmount: total.toFixed(2),
      paidAmount: paid.toFixed(2),
      remainingAmount: remaining.toFixed(2),
      status: "AT_HARVEST",
      overdueDays: 0,
    };
  }

  const overdueDays = input.dueDate
    ? Math.max(0, diffDaysDateOnly(input.todayStr, input.dueDate))
    : 0;

  let status: DerivedReceivableStatus = "PENDING";
  if (overdueDays > 0) {
    status = "OVERDUE";
  } else if (paid.gt(0)) {
    status = "PARTIAL";
  }

  return {
    totalAmount: total.toFixed(2),
    paidAmount: paid.toFixed(2),
    remainingAmount: remaining.toFixed(2),
    status,
    overdueDays,
  };
}

export interface OpenReceivableCandidate {
  id: string;
  remainingAmount: string | Decimal;
  dueDate: string | null;
  createdAt: Date | string;
}

export interface PlannedAllocation {
  receivableId: string;
  amount: string;
}

export function planAutoAllocations(
  paymentAmount: string | Decimal,
  candidates: readonly OpenReceivableCandidate[],
): {
  allocations: PlannedAllocation[];
  allocatedTotal: string;
  advanceAmount: string;
} {
  let pool = toMoney(paymentAmount);
  if (pool.lte(0)) {
    throw new Error("Tahsilat tutarı sıfırdan büyük olmalıdır.");
  }

  const sorted = [...candidates]
    .filter((c) => toMoney(c.remainingAmount).gt(0))
    .sort((a, b) => {
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return aTime - bTime;
    });

  const allocations: PlannedAllocation[] = [];
  let allocatedTotal = new MoneyDecimal(0);

  for (const item of sorted) {
    if (pool.lte(0)) break;
    const rem = toMoney(item.remainingAmount);
    const take = Decimal.min(pool, rem).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    if (take.gt(0)) {
      allocations.push({ receivableId: item.id, amount: take.toFixed(2) });
      allocatedTotal = allocatedTotal.plus(take);
      pool = pool.minus(take);
    }
  }

  return {
    allocations,
    allocatedTotal: allocatedTotal.toFixed(2),
    advanceAmount: pool.toFixed(2),
  };
}

export function validateManualAllocations(
  paymentAmount: string | Decimal,
  requested: ReadonlyArray<{ receivableId: string; amount: string | Decimal }>,
  openByReceivableId: ReadonlyMap<string, string | Decimal>,
): {
  allocations: PlannedAllocation[];
  allocatedTotal: string;
  advanceAmount: string;
} {
  const payment = toMoney(paymentAmount);
  if (payment.lte(0)) {
    throw new Error("Ödeme tutarı sıfırdan büyük olmalıdır.");
  }

  const seen = new Set<string>();
  const allocations: PlannedAllocation[] = [];
  let allocatedTotal = new MoneyDecimal(0);

  for (const row of requested) {
    if (seen.has(row.receivableId)) {
      throw new Error("Aynı alacak satırına birden fazla dağıtım girilemez.");
    }
    seen.add(row.receivableId);

    const amount = toMoney(row.amount);
    if (amount.lte(0)) {
      throw new Error("Dağıtım tutarı sıfırdan büyük olmalıdır.");
    }

    const remainingRaw = openByReceivableId.get(row.receivableId);
    if (remainingRaw === undefined) {
      throw new Error("Seçilen alacak bu müşteriye ait değil veya kapalı.");
    }

    const remaining = toMoney(remainingRaw);
    if (amount.gt(remaining)) {
      throw new Error(
        "Alacağa dağıtılan tutar kalan borç tutarını aşamaz.",
      );
    }

    allocations.push({
      receivableId: row.receivableId,
      amount: amount.toFixed(2),
    });
    allocatedTotal = allocatedTotal.plus(amount);
  }

  if (allocatedTotal.gt(payment)) {
    throw new Error(
      "Alacaklara dağıtılan toplam tutar ödeme tutarını aşamaz.",
    );
  }

  return {
    allocations,
    allocatedTotal: allocatedTotal.toFixed(2),
    advanceAmount: payment.minus(allocatedTotal).toFixed(2),
  };
}

export type AgingBucketKey = "0-30" | "31-60" | "61-90" | "90+";

export function resolveAgingBucket(overdueDays: number): AgingBucketKey {
  if (overdueDays <= 30) return "0-30";
  if (overdueDays <= 60) return "31-60";
  if (overdueDays <= 90) return "61-90";
  return "90+";
}

const EXCEL_FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

/**
 * Excel CSV/XLSX formul enjeksiyonunu onlemek icin tehlikeli baslangiclari
 * tek tirnak (') ile etkisizlestirir.
 */
export function sanitizeExcelText(raw: string | null | undefined): string {
  if (!raw) return "";
  const cleaned = raw.replace(/\0/g, "");
  if (EXCEL_FORMULA_PREFIX_RE.test(cleaned)) {
    return `'${cleaned}`;
  }
  return cleaned;
}
