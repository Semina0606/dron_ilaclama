import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  getIstanbulTodayString,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import type {
  CheckStatusValue,
  DerivedReceivableStatus,
  PaymentMethodValue,
} from "@/lib/finance-constants";
import {
  computeProfitSummary,
  deriveReceivableInfo,
  toMoney,
} from "@/lib/finance-math";
import type { NotificationChannelKey } from "@/lib/notification-templates";
import { getLastReminderByReceivableIds } from "@/server/services/payment-reminder.service";

export interface FinanceDateRangeFilter {
  startDate: string;
  endDate: string;
  type?: "ALL" | "INCOME" | "EXPENSE";
  category?: string;
  customerId?: string;
}

export interface FinanceSummaryDTO {
  income: string;
  expense: string;
  net: string;
  marginPercent: string;
  transactionCount: number;
}

function buildPostedTransactionWhere(
  filter: FinanceDateRangeFilter,
): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = {
    status: "POSTED",
    deletedAt: null,
    date: {
      gte: parseDateOnly(filter.startDate),
      lte: parseDateOnly(filter.endDate),
    },
  };
  if (filter.type && filter.type !== "ALL") {
    where.type = filter.type;
  }
  if (filter.category) {
    where.category = filter.category;
  }
  if (filter.customerId) {
    where.customerId = filter.customerId;
  }
  return where;
}

export async function getFinanceSummary(
  filter: FinanceDateRangeFilter,
): Promise<FinanceSummaryDTO> {
  const baseWhere = buildPostedTransactionWhere(filter);

  const [incPos, incRev, expPos, expRev, totalCount] = await Promise.all([
    db.transaction.aggregate({
      where: { ...baseWhere, type: "INCOME", reversesId: null },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: { ...baseWhere, type: "INCOME", reversesId: { not: null } },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: { ...baseWhere, type: "EXPENSE", reversesId: null },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: { ...baseWhere, type: "EXPENSE", reversesId: { not: null } },
      _sum: { amount: true },
    }),
    db.transaction.count({ where: baseWhere }),
  ]);

  const incomeNet = toMoney(incPos._sum.amount?.toString() ?? "0").minus(
    toMoney(incRev._sum.amount?.toString() ?? "0"),
  );
  const expenseNet = toMoney(expPos._sum.amount?.toString() ?? "0").minus(
    toMoney(expRev._sum.amount?.toString() ?? "0"),
  );

  const summary = computeProfitSummary(incomeNet, expenseNet);
  return { ...summary, transactionCount: totalCount };
}

export interface TransactionRowDTO {
  id: string;
  type: "INCOME" | "EXPENSE";
  status: "POSTED" | "DRAFT";
  category: string;
  amount: string;
  date: string;
  method: PaymentMethodValue;
  customerId: string | null;
  customerName: string | null;
  description: string;
  receiptFileId: string | null;
  checkNo: string | null;
  checkDueDate: string | null;
  checkStatus: CheckStatusValue | null;
  reversesId: string | null;
  isReversed: boolean;
  reversalReason: string | null;
  allocatedAmount: string;
}

export interface PaginatedTransactionsDTO {
  items: TransactionRowDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listTransactions(
  filter: FinanceDateRangeFilter & { page?: number; pageSize?: number },
): Promise<PaginatedTransactionsDTO> {
  const pageSize = Math.min(100, Math.max(1, filter.pageSize ?? 20));
  const page = Math.max(1, filter.page ?? 1);
  const where = buildPostedTransactionWhere(filter);

  const [total, rows] = await Promise.all([
    db.transaction.count({ where }),
    db.transaction.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        type: true,
        status: true,
        category: true,
        amount: true,
        date: true,
        method: true,
        customerId: true,
        customer: { select: { fullName: true } },
        description: true,
        receiptFileId: true,
        checkNo: true,
        checkDueDate: true,
        checkStatus: true,
        reversesId: true,
        reversedBy: { select: { id: true } },
        reversalReason: true,
        allocations: {
          where: { reversedAt: null },
          select: { amount: true },
        },
      },
    }),
  ]);

  const items: TransactionRowDTO[] = rows.map((r) => {
    const allocated = r.allocations.reduce<Decimal>(
      (acc, a) => acc.plus(toMoney(a.amount.toString())),
      toMoney("0"),
    );
    return {
      id: r.id,
      type: r.type,
      status: r.status,
      category: r.category,
      amount: toMoney(r.amount.toString()).toFixed(2),
      date: toDateOnlyString(r.date),
      method: r.method,
      customerId: r.customerId,
      customerName: r.customer?.fullName ?? null,
      description: r.description,
      receiptFileId: r.receiptFileId,
      checkNo: r.checkNo,
      checkDueDate: r.checkDueDate ? toDateOnlyString(r.checkDueDate) : null,
      checkStatus: r.checkStatus,
      reversesId: r.reversesId,
      isReversed: Boolean(r.reversedBy),
      reversalReason: r.reversalReason,
      allocatedAmount: allocated.toFixed(2),
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export interface MonthlyCashflowPoint {
  month: string; // YYYY-MM
  label: string; // Oca 26
  income: number;
  expense: number;
  net: number;
}

const TR_MONTH_SHORT = [
  "Oca",
  "Şub",
  "Mar",
  "Nis",
  "May",
  "Haz",
  "Tem",
  "Ağu",
  "Eyl",
  "Eki",
  "Kas",
  "Ara",
] as const;

export async function getMonthlyCashflowSeries(
  monthsCount = 6,
  todayStr: string = getIstanbulTodayString(),
): Promise<MonthlyCashflowPoint[]> {
  const [yStr, mStr] = todayStr.split("-");
  const endYear = Number(yStr);
  const endMonthIdx = Number(mStr) - 1;

  const keys: string[] = [];
  for (let i = monthsCount - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(endYear, endMonthIdx - i, 1));
    const yy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    keys.push(`${yy}-${mm}`);
  }

  const startMonthDate = parseDateOnly(`${keys[0]}-01`);
  const endMonthDate = new Date(Date.UTC(endYear, endMonthIdx + 1, 0));

  const rows = await db.transaction.findMany({
    where: {
      status: "POSTED",
      deletedAt: null,
      date: { gte: startMonthDate, lte: endMonthDate },
    },
    select: {
      type: true,
      amount: true,
      date: true,
      reversesId: true,
    },
  });

  const byMonth = new Map<string, { income: Decimal; expense: Decimal }>();
  for (const key of keys) {
    byMonth.set(key, { income: toMoney("0"), expense: toMoney("0") });
  }

  for (const row of rows) {
    const mKey = toDateOnlyString(row.date).slice(0, 7);
    const bucket = byMonth.get(mKey);
    if (!bucket) continue;
    const amt = toMoney(row.amount.toString());
    const signed = row.reversesId ? amt.negated() : amt;
    if (row.type === "INCOME") {
      bucket.income = bucket.income.plus(signed);
    } else {
      bucket.expense = bucket.expense.plus(signed);
    }
  }

  return keys.map((month) => {
    const [yy, mm] = month.split("-");
    const monthLabel = `${TR_MONTH_SHORT[Number(mm) - 1] ?? mm} ${yy?.slice(2) ?? ""}`;
    const bucket = byMonth.get(month) ?? {
      income: toMoney("0"),
      expense: toMoney("0"),
    };
    const net = bucket.income.minus(bucket.expense);
    return {
      month,
      label: monthLabel,
      income: Number(bucket.income.toFixed(2)),
      expense: Number(bucket.expense.toFixed(2)),
      net: Number(net.toFixed(2)),
    };
  });
}

export interface CategoryBreakdownItem {
  category: string;
  amount: string;
  numericAmount: number;
}

export async function getExpenseByCategory(
  filter: Pick<FinanceDateRangeFilter, "startDate" | "endDate">,
): Promise<CategoryBreakdownItem[]> {
  const baseWhere: Prisma.TransactionWhereInput = {
    type: "EXPENSE",
    status: "POSTED",
    deletedAt: null,
    date: {
      gte: parseDateOnly(filter.startDate),
      lte: parseDateOnly(filter.endDate),
    },
  };

  const [pos, rev] = await Promise.all([
    db.transaction.groupBy({
      by: ["category"],
      where: { ...baseWhere, reversesId: null },
      _sum: { amount: true },
    }),
    db.transaction.groupBy({
      by: ["category"],
      where: { ...baseWhere, reversesId: { not: null } },
      _sum: { amount: true },
    }),
  ]);

  const map = new Map<string, Decimal>();
  for (const row of pos) {
    map.set(row.category, toMoney(row._sum.amount?.toString() ?? "0"));
  }
  for (const row of rev) {
    const cur = map.get(row.category) ?? toMoney("0");
    map.set(
      row.category,
      cur.minus(toMoney(row._sum.amount?.toString() ?? "0")),
    );
  }

  return [...map.entries()]
    .filter(([, amt]) => amt.gt(0))
    .sort((a, b) => b[1].comparedTo(a[1]))
    .map(([category, amt]) => ({
      category,
      amount: amt.toFixed(2),
      numericAmount: Number(amt.toFixed(2)),
    }));
}

export interface ReceivableRowDTO {
  id: string;
  operationId: string;
  operationDate: string;
  fieldName: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  reminderOptOut: boolean;
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  dueType: "FIXED" | "AT_HARVEST" | "ON_DELIVERY";
  dueDate: string | null;
  status: DerivedReceivableStatus;
  overdueDays: number;
  lastReminderAt: string | null;
  lastReminderChannel: NotificationChannelKey | null;
}

export interface PaymentsOverviewTotalsDTO {
  totalOpenReceivables: string;
  overdueReceivables: string;
  next7DaysReceivables: string;
  totalCustomerAdvances: string;
}

export async function getPaymentsOverviewTotals(
  receivables: readonly ReceivableRowDTO[],
  todayStr: string = getIstanbulTodayString(),
): Promise<PaymentsOverviewTotalsDTO> {
  const [incomePos, incomeRev, allocSum] = await Promise.all([
    db.transaction.aggregate({
      where: {
        type: "INCOME",
        status: "POSTED",
        deletedAt: null,
        customerId: { not: null },
        reversesId: null,
      },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: {
        type: "INCOME",
        status: "POSTED",
        deletedAt: null,
        customerId: { not: null },
        reversesId: { not: null },
      },
      _sum: { amount: true },
    }),
    db.allocation.aggregate({
      where: { reversedAt: null },
      _sum: { amount: true },
    }),
  ]);

  const netCustomerPayments = toMoney(
    incomePos._sum.amount?.toString() ?? "0",
  ).minus(toMoney(incomeRev._sum.amount?.toString() ?? "0"));
  const totalAllocated = toMoney(allocSum._sum.amount?.toString() ?? "0");
  const totalAdvances = Decimal.max(
    toMoney("0"),
    netCustomerPayments.minus(totalAllocated),
  );

  let totalOpen = toMoney("0");
  let overdue = toMoney("0");
  let next7Days = toMoney("0");

  const todayMs = parseDateOnly(todayStr).getTime();
  const sevenDaysMs = todayMs + 7 * 24 * 60 * 60 * 1000;

  for (const rec of receivables) {
    if (rec.status === "PAID") continue;
    const rem = toMoney(rec.remainingAmount);
    totalOpen = totalOpen.plus(rem);
    if (rec.status === "OVERDUE") {
      overdue = overdue.plus(rem);
    } else if (rec.dueDate) {
      const dueMs = parseDateOnly(rec.dueDate).getTime();
      if (dueMs >= todayMs && dueMs <= sevenDaysMs) {
        next7Days = next7Days.plus(rem);
      }
    }
  }

  return {
    totalOpenReceivables: totalOpen.toFixed(2),
    overdueReceivables: overdue.toFixed(2),
    next7DaysReceivables: next7Days.toFixed(2),
    totalCustomerAdvances: totalAdvances.toFixed(2),
  };
}

export async function listReceivables(params?: {
  customerId?: string;
  statusFilter?: "ALL" | "OPEN" | "OVERDUE" | "AT_HARVEST" | "PAID";
  limit?: number;
}): Promise<ReceivableRowDTO[]> {
  const todayStr = getIstanbulTodayString();
  const rows = await db.receivable.findMany({
    where: {
      deletedAt: null,
      ...(params?.customerId ? { customerId: params.customerId } : {}),
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
    take: params?.limit ?? 200,
    select: {
      id: true,
      operationId: true,
      customerId: true,
      totalAmount: true,
      description: true,
      dueType: true,
      dueDate: true,
      createdAt: true,
      customer: {
        select: {
          fullName: true,
          phone: true,
          email: true,
          reminderOptOut: true,
        },
      },
      operation: {
        select: { operationDate: true, field: { select: { name: true } } },
      },
    },
  });

  if (rows.length === 0) return [];

  const [allocSums, lastReminderMap] = await Promise.all([
    db.allocation.groupBy({
      by: ["receivableId"],
      where: {
        receivableId: { in: rows.map((r) => r.id) },
        reversedAt: null,
      },
      _sum: { amount: true },
    }),
    getLastReminderByReceivableIds(rows.map((r) => r.id)),
  ]);
  const paidMap = new Map<string, string>(
    allocSums.map((a) => [
      a.receivableId,
      toMoney(a._sum.amount?.toString() ?? "0").toFixed(2),
    ]),
  );

  const mapped: ReceivableRowDTO[] = rows.map((r) => {
    const dueDateStr = r.dueDate ? toDateOnlyString(r.dueDate) : null;
    const derived = deriveReceivableInfo({
      totalAmount: r.totalAmount.toString(),
      paidAmount: paidMap.get(r.id) ?? "0",
      dueType: r.dueType,
      dueDate: dueDateStr,
      todayStr,
    });
    return {
      id: r.id,
      operationId: r.operationId ?? "",
      operationDate: r.operation
        ? toDateOnlyString(r.operation.operationDate)
        : toDateOnlyString(r.createdAt),
      fieldName: r.operation
        ? r.operation.field.name
        : r.description || "Manuel Alacak",
      customerId: r.customerId,
      customerName: r.customer.fullName,
      customerPhone: r.customer.phone,
      customerEmail: r.customer.email,
      reminderOptOut: r.customer.reminderOptOut,
      totalAmount: derived.totalAmount,
      paidAmount: derived.paidAmount,
      remainingAmount: derived.remainingAmount,
      dueType: r.dueType,
      dueDate: dueDateStr,
      status: derived.status,
      overdueDays: derived.overdueDays,
      lastReminderAt: lastReminderMap.get(r.id)?.sentAt ?? null,
      lastReminderChannel: lastReminderMap.get(r.id)?.channel ?? null,
    };
  });

  const filter = params?.statusFilter ?? "ALL";
  if (filter === "ALL") return mapped;
  if (filter === "OPEN") return mapped.filter((r) => r.status !== "PAID");
  if (filter === "OVERDUE") return mapped.filter((r) => r.status === "OVERDUE");
  if (filter === "AT_HARVEST") {
    return mapped.filter((r) => r.status === "AT_HARVEST");
  }
  return mapped.filter((r) => r.status === "PAID");
}
