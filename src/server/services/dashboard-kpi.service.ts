import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { getIstanbulTodayString, parseDateOnly } from "@/lib/date";
import {
  DASHBOARD_CACHE_TAG,
  FINANCE_CACHE_TAG,
} from "@/lib/finance-constants";
import { toMoney } from "@/lib/finance-math";
import {
  getFinanceSummary,
  getMonthlyCashflowSeries,
  listReceivables,
  type MonthlyCashflowPoint,
  type ReceivableRowDTO,
} from "@/server/services/finance-query.service";
import {
  getReceivablesAgingReport,
  listChecksReport,
  type CheckRowDTO,
  type ReceivablesAgingReportDTO,
} from "@/server/services/finance-reports.service";

export interface DashboardFinanceSnapshot {
  monthIncome: string;
  monthExpense: string;
  monthNet: string;
  monthMarginPercent: string;
  pendingReceivablesTotal: string;
  pendingReceivablesCount: number;
  overdueReceivablesCount: number;
  incomeSparkline: number[];
  expenseSparkline: number[];
  netSparkline: number[];
  monthlySeries: MonthlyCashflowPoint[];
  upcomingReceivables: ReceivableRowDTO[];
  agingTotals: ReceivablesAgingReportDTO["totals"];
  dueSoonChecks: CheckRowDTO[];
  draftExpenseCount: number;
  todayJobCount: number;
}

async function computeAdminDashboardSnapshot(): Promise<DashboardFinanceSnapshot> {
  const todayStr = getIstanbulTodayString();
  const [yStr, mStr] = todayStr.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  const monthStart = `${yStr}-${mStr}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthEnd = `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`;
  const todayDate = parseDateOnly(todayStr);

  const [
    monthSummary,
    monthlySeries,
    openReceivables,
    aging,
    pendingChecks,
    draftExpenseCount,
    todayAppts,
    todayOps,
  ] = await Promise.all([
    getFinanceSummary({ startDate: monthStart, endDate: monthEnd }),
    getMonthlyCashflowSeries(6, todayStr),
    listReceivables({ statusFilter: "OPEN", limit: 300 }),
    getReceivablesAgingReport(),
    listChecksReport("PENDING"),
    db.transaction.count({ where: { status: "DRAFT", deletedAt: null } }),
    db.appointment.count({
      where: {
        date: todayDate,
        status: { in: ["PENDING", "APPROVED"] },
        deletedAt: null,
      },
    }),
    db.sprayingOperation.count({
      where: {
        operationDate: todayDate,
        status: { in: ["PLANNED", "IN_PROGRESS"] },
        deletedAt: null,
      },
    }),
  ]);

  let pendingTotal = toMoney("0");
  let overdueCount = 0;
  for (const r of openReceivables) {
    pendingTotal = pendingTotal.plus(toMoney(r.remainingAmount));
    if (r.status === "OVERDUE") overdueCount += 1;
  }

  const upcomingReceivables = openReceivables
    .filter((r) => r.status !== "AT_HARVEST")
    .sort((a, b) => {
      if (a.overdueDays !== b.overdueDays) return b.overdueDays - a.overdueDays;
      return (a.dueDate ?? "9999-99-99").localeCompare(b.dueDate ?? "9999-99-99");
    })
    .slice(0, 5);

  const dueSoonChecks = pendingChecks.filter((c) => c.isDueSoon).slice(0, 5);

  return {
    monthIncome: monthSummary.income,
    monthExpense: monthSummary.expense,
    monthNet: monthSummary.net,
    monthMarginPercent: monthSummary.marginPercent,
    pendingReceivablesTotal: pendingTotal.toFixed(2),
    pendingReceivablesCount: openReceivables.length,
    overdueReceivablesCount: overdueCount,
    incomeSparkline: monthlySeries.map((p) => p.income),
    expenseSparkline: monthlySeries.map((p) => p.expense),
    netSparkline: monthlySeries.map((p) => p.net),
    monthlySeries,
    upcomingReceivables,
    agingTotals: aging.totals,
    dueSoonChecks,
    draftExpenseCount,
    todayJobCount: todayAppts + todayOps,
  };
}

export const getAdminDashboardSnapshot = unstable_cache(
  computeAdminDashboardSnapshot,
  ["admin-dashboard-finance-snapshot"],
  {
    revalidate: 60,
    tags: [FINANCE_CACHE_TAG, DASHBOARD_CACHE_TAG],
  },
);
