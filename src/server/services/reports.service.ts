import Decimal from "decimal.js";
import { db } from "@/lib/db";
import { parseDateOnly, toDateOnlyString } from "@/lib/date";
import { diffDaysDateOnly, toMoney } from "@/lib/finance-math";
import {
  buildProfitabilityBreakdownRows,
  computePercentChange,
  safeDivMoney,
  shiftDateRangeByYears,
  type BreakdownRawBucket,
  type ProfitabilityBreakdownRowDTO,
} from "@/lib/report-math";
import { AuthError, type SessionUser } from "@/server/dal/guards";
import {
  getExpenseByCategory,
  getFinanceSummary,
  listReceivables,
} from "@/server/services/finance-query.service";

export interface ReportDateRange {
  startDate: string;
  endDate: string;
}

export type BreakdownDimension =
  | "customer"
  | "region"
  | "crop"
  | "drone"
  | "operator";

export interface OperatorReportRowDTO {
  operatorId: string;
  operatorName: string;
  operationCount: number;
  totalDecare: string;
  totalHours: string;
  totalRevenue: string;
  revenuePerHour: string;
}

export interface CustomerRankRowDTO {
  customerId: string;
  customerName: string;
  region: string;
  operationCount: number;
  totalDecare: string;
  totalTurnover: string;
  avgPaymentDays: number | null;
  overdueAmount: string;
  openAmount: string;
}

export interface YoYComparisonDTO {
  currentRange: ReportDateRange;
  previousRange: ReportDateRange;
  current: {
    income: string;
    expense: string;
    net: string;
    decare: string;
    operationCount: number;
  };
  previous: {
    income: string;
    expense: string;
    net: string;
    decare: string;
    operationCount: number;
  };
  changes: {
    incomePercent: string | null;
    expensePercent: string | null;
    decarePercent: string | null;
  };
  chartRows: Array<{
    metric: string;
    current: number;
    previous: number;
  }>;
}

export interface AdminReportsDashboardDTO {
  range: ReportDateRange;
  summary: {
    financeIncome: string;
    financeExpense: string;
    financeNet: string;
    financeMarginPercent: string;
    operationRevenue: string;
    operationCount: number;
    totalDecare: string;
    totalHours: string;
    revenuePerDecare: string;
    costPerDecare: string;
    revenuePerHour: string;
  };
  expenseCategories: Array<{ category: string; amount: string }>;
  breakdowns: Record<BreakdownDimension, ProfitabilityBreakdownRowDTO[]>;
  operators: OperatorReportRowDTO[];
  yoy: YoYComparisonDTO;
  bestCustomers: CustomerRankRowDTO[];
  riskyCustomers: CustomerRankRowDTO[];
}

export function assertReportsAdminAccess(actor: SessionUser): void {
  if (actor.role !== "ADMIN") {
    throw new AuthError(
      "FORBIDDEN",
      "Raporlar ekranına yalnızca yönetici (ADMIN) erişebilir.",
    );
  }
}

function accumulateBucket(
  map: Map<string, BreakdownRawBucket>,
  key: string,
  label: string,
  decare: Decimal,
  hours: Decimal,
  revenue: Decimal,
) {
  const existing = map.get(key) ?? {
    key,
    label,
    operationCount: 0,
    decare: new Decimal(0),
    hours: new Decimal(0),
    revenue: toMoney("0"),
  };
  existing.operationCount += 1;
  existing.decare = existing.decare.plus(decare);
  existing.hours = existing.hours.plus(hours);
  existing.revenue = existing.revenue.plus(revenue);
  map.set(key, existing);
}

export async function getAdminReportsDashboard(
  range: ReportDateRange,
  actor: SessionUser,
): Promise<AdminReportsDashboardDTO> {
  assertReportsAdminAccess(actor);

  const prevRange = shiftDateRangeByYears(range.startDate, range.endDate, -1);
  const startDt = parseDateOnly(range.startDate);
  const endDt = parseDateOnly(range.endDate);
  const prevStartDt = parseDateOnly(prevRange.startDate);
  const prevEndDt = parseDateOnly(prevRange.endDate);

  const [
    financeSummary,
    prevFinanceSummary,
    expenseCategories,
    operations,
    operatorGroupBy,
    prevOpAgg,
    openReceivables,
    allocations,
  ] = await Promise.all([
    getFinanceSummary({ startDate: range.startDate, endDate: range.endDate }),
    getFinanceSummary({
      startDate: prevRange.startDate,
      endDate: prevRange.endDate,
    }),
    getExpenseByCategory({ startDate: range.startDate, endDate: range.endDate }),
    db.sprayingOperation.findMany({
      where: {
        status: "COMPLETED",
        deletedAt: null,
        operationDate: { gte: startDt, lte: endDt },
      },
      take: 5000,
      select: {
        id: true,
        customerId: true,
        operatorId: true,
        droneId: true,
        sprayedDecare: true,
        durationHours: true,
        totalAmount: true,
        customer: { select: { fullName: true, region: true } },
        field: { select: { cropType: true } },
        operator: { select: { name: true } },
        drone: { select: { name: true } },
      },
    }),
    db.sprayingOperation.groupBy({
      by: ["operatorId"],
      where: {
        status: "COMPLETED",
        deletedAt: null,
        operationDate: { gte: startDt, lte: endDt },
      },
      _count: { id: true },
      _sum: { sprayedDecare: true, durationHours: true, totalAmount: true },
    }),
    db.sprayingOperation.aggregate({
      where: {
        status: "COMPLETED",
        deletedAt: null,
        operationDate: { gte: prevStartDt, lte: prevEndDt },
      },
      _count: { id: true },
      _sum: { sprayedDecare: true },
    }),
    listReceivables({ statusFilter: "OPEN", limit: 2000 }),
    db.allocation.findMany({
      where: {
        reversedAt: null,
        transaction: {
          status: "POSTED",
          deletedAt: null,
          date: { gte: startDt, lte: endDt },
        },
      },
      take: 5000,
      select: {
        transaction: { select: { date: true } },
        receivable: {
          select: {
            customerId: true,
            createdAt: true,
            operation: { select: { operationDate: true } },
          },
        },
      },
    }),
  ]);

  const operatorIds = operatorGroupBy.map((g) => g.operatorId);
  const operatorUsers =
    operatorIds.length > 0
      ? await db.user.findMany({
          where: { id: { in: operatorIds } },
          select: { id: true, name: true },
        })
      : [];
  const operatorNameMap = new Map(operatorUsers.map((u) => [u.id, u.name]));

  let totalDecare = new Decimal(0);
  let totalHours = new Decimal(0);
  let totalOpRevenue = toMoney("0");

  const customerMap = new Map<string, BreakdownRawBucket>();
  const regionMap = new Map<string, BreakdownRawBucket>();
  const cropMap = new Map<string, BreakdownRawBucket>();
  const droneMap = new Map<string, BreakdownRawBucket>();
  const operatorMap = new Map<string, BreakdownRawBucket>();
  const customerRegionMap = new Map<string, string>();

  for (const op of operations) {
    const dec = new Decimal(op.sprayedDecare.toString());
    const hrs = new Decimal(op.durationHours.toString());
    const rev = toMoney(op.totalAmount.toString());

    totalDecare = totalDecare.plus(dec);
    totalHours = totalHours.plus(hrs);
    totalOpRevenue = totalOpRevenue.plus(rev);

    const regionLabel = op.customer.region.trim() || "Bölgesiz";
    customerRegionMap.set(op.customerId, regionLabel);

    accumulateBucket(customerMap, op.customerId, op.customer.fullName, dec, hrs, rev);
    accumulateBucket(regionMap, regionLabel, regionLabel, dec, hrs, rev);
    accumulateBucket(
      cropMap,
      op.field.cropType.trim() || "Belirtilmemiş",
      op.field.cropType.trim() || "Belirtilmemiş",
      dec,
      hrs,
      rev,
    );
    accumulateBucket(
      droneMap,
      op.droneId ?? "UNASSIGNED",
      op.drone?.name ?? "Dron Atanmamış",
      dec,
      hrs,
      rev,
    );
    accumulateBucket(operatorMap, op.operatorId, op.operator.name, dec, hrs, rev);
  }

  const periodExpenseDec = toMoney(financeSummary.expense);

  const breakdowns: Record<BreakdownDimension, ProfitabilityBreakdownRowDTO[]> = {
    customer: buildProfitabilityBreakdownRows([...customerMap.values()], periodExpenseDec),
    region: buildProfitabilityBreakdownRows([...regionMap.values()], periodExpenseDec),
    crop: buildProfitabilityBreakdownRows([...cropMap.values()], periodExpenseDec),
    drone: buildProfitabilityBreakdownRows([...droneMap.values()], periodExpenseDec),
    operator: buildProfitabilityBreakdownRows([...operatorMap.values()], periodExpenseDec),
  };

  const operators: OperatorReportRowDTO[] = operatorGroupBy
    .map((g) => {
      const dec = new Decimal(g._sum.sprayedDecare?.toString() ?? "0");
      const hrs = new Decimal(g._sum.durationHours?.toString() ?? "0");
      const rev = toMoney(g._sum.totalAmount?.toString() ?? "0");
      return {
        operatorId: g.operatorId,
        operatorName: operatorNameMap.get(g.operatorId) ?? "Operatör",
        operationCount: g._count.id,
        totalDecare: dec.toFixed(2),
        totalHours: hrs.toFixed(2),
        totalRevenue: rev.toFixed(2),
        revenuePerHour: safeDivMoney(rev, hrs),
      };
    })
    .sort((a, b) => Number(b.totalDecare) - Number(a.totalDecare));

  // Ortalama odeme suresi (gun) ve geciken tutar hesabi
  const paymentDaysByCustomer = new Map<string, number[]>();
  for (const alloc of allocations) {
    const txDateStr = toDateOnlyString(alloc.transaction.date);
    const opDateStr = toDateOnlyString(
      alloc.receivable.operation?.operationDate ?? alloc.receivable.createdAt,
    );
    const days = Math.max(0, diffDaysDateOnly(txDateStr, opDateStr));
    const list = paymentDaysByCustomer.get(alloc.receivable.customerId) ?? [];
    list.push(days);
    paymentDaysByCustomer.set(alloc.receivable.customerId, list);
  }

  const overdueByCustomer = new Map<
    string,
    { name: string; open: Decimal; overdue: Decimal }
  >();
  for (const r of openReceivables) {
    const rem = toMoney(r.remainingAmount);
    if (rem.lte(0)) continue;
    const entry = overdueByCustomer.get(r.customerId) ?? {
      name: r.customerName,
      open: toMoney("0"),
      overdue: toMoney("0"),
    };
    entry.open = entry.open.plus(rem);
    if (r.status === "OVERDUE") {
      entry.overdue = entry.overdue.plus(rem);
    }
    overdueByCustomer.set(r.customerId, entry);
  }

  const allCustomerIds = new Set<string>([
    ...customerMap.keys(),
    ...overdueByCustomer.keys(),
  ]);

  const customerRows: CustomerRankRowDTO[] = [...allCustomerIds].map((cid) => {
    const opBucket = customerMap.get(cid);
    const debt = overdueByCustomer.get(cid);
    const daysList = paymentDaysByCustomer.get(cid) ?? [];
    const avgDays =
      daysList.length > 0
        ? Math.round(daysList.reduce((a, b) => a + b, 0) / daysList.length)
        : null;

    return {
      customerId: cid,
      customerName: opBucket?.label ?? debt?.name ?? "Müşteri",
      region: customerRegionMap.get(cid) ?? "—",
      operationCount: opBucket?.operationCount ?? 0,
      totalDecare: opBucket ? opBucket.decare.toFixed(2) : "0.00",
      totalTurnover: opBucket ? opBucket.revenue.toFixed(2) : "0.00",
      avgPaymentDays: avgDays,
      overdueAmount: debt ? debt.overdue.toFixed(2) : "0.00",
      openAmount: debt ? debt.open.toFixed(2) : "0.00",
    };
  });

  const bestCustomers = [...customerRows]
    .filter((c) => Number(c.totalTurnover) > 0)
    .sort((a, b) => Number(b.totalTurnover) - Number(a.totalTurnover));

  const riskyCustomers = [...customerRows]
    .filter((c) => Number(c.overdueAmount) > 0 || Number(c.openAmount) > 0)
    .sort((a, b) => {
      const ovDiff = Number(b.overdueAmount) - Number(a.overdueAmount);
      if (ovDiff !== 0) return ovDiff;
      return Number(b.openAmount) - Number(a.openAmount);
    });

  const prevDecareStr = prevOpAgg._sum.sprayedDecare
    ? new Decimal(prevOpAgg._sum.sprayedDecare.toString()).toFixed(2)
    : "0.00";
  const curDecareStr = totalDecare.toFixed(2);

  const yoy: YoYComparisonDTO = {
    currentRange: range,
    previousRange: prevRange,
    current: {
      income: financeSummary.income,
      expense: financeSummary.expense,
      net: financeSummary.net,
      decare: curDecareStr,
      operationCount: operations.length,
    },
    previous: {
      income: prevFinanceSummary.income,
      expense: prevFinanceSummary.expense,
      net: prevFinanceSummary.net,
      decare: prevDecareStr,
      operationCount: prevOpAgg._count.id,
    },
    changes: {
      incomePercent: computePercentChange(
        financeSummary.income,
        prevFinanceSummary.income,
      ),
      expensePercent: computePercentChange(
        financeSummary.expense,
        prevFinanceSummary.expense,
      ),
      decarePercent: computePercentChange(curDecareStr, prevDecareStr),
    },
    chartRows: [
      {
        metric: "Gelir (₺)",
        current: Number(financeSummary.income),
        previous: Number(prevFinanceSummary.income),
      },
      {
        metric: "Gider (₺)",
        current: Number(financeSummary.expense),
        previous: Number(prevFinanceSummary.expense),
      },
      {
        metric: "Net Kâr (₺)",
        current: Number(financeSummary.net),
        previous: Number(prevFinanceSummary.net),
      },
    ],
  };

  return {
    range,
    summary: {
      financeIncome: financeSummary.income,
      financeExpense: financeSummary.expense,
      financeNet: financeSummary.net,
      financeMarginPercent: financeSummary.marginPercent,
      operationRevenue: totalOpRevenue.toFixed(2),
      operationCount: operations.length,
      totalDecare: curDecareStr,
      totalHours: totalHours.toFixed(2),
      revenuePerDecare: safeDivMoney(totalOpRevenue, totalDecare),
      costPerDecare: safeDivMoney(periodExpenseDec, totalDecare),
      revenuePerHour: safeDivMoney(totalOpRevenue, totalHours),
    },
    expenseCategories: expenseCategories.map((c) => ({
      category: c.category,
      amount: c.amount,
    })),
    breakdowns,
    operators,
    yoy,
    bestCustomers,
    riskyCustomers,
  };
}
