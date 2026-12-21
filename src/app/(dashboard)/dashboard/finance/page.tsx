import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FinancePageClient } from "@/components/finance/finance-page-client";
import { db } from "@/lib/db";
import { getIstanbulTodayString } from "@/lib/date";
import { getCurrentUser } from "@/server/dal/guards";
import {
  getExpenseByCategory,
  getFinanceSummary,
  getMonthlyCashflowSeries,
  listTransactions,
} from "@/server/services/finance-query.service";
import { listRecurringAndDraftExpenses } from "@/server/services/finance-reports.service";
import { listPeriodLocks } from "@/server/services/period-lock.service";

export const metadata: Metadata = {
  title: "Gelir & Gider",
};

interface FinancePageProps {
  searchParams: Promise<{
    preset?: string;
    start?: string;
    end?: string;
    type?: string;
    category?: string;
    customerId?: string;
    page?: string;
    new?: string;
  }>;
}

function resolveDateRange(
  todayStr: string,
  preset?: string,
  customStart?: string,
  customEnd?: string,
): { preset: string; startDate: string; endDate: string } {
  const [yStr, mStr] = todayStr.split("-");
  const year = Number(yStr);
  const month = Number(mStr);

  if (
    preset === "custom" &&
    customStart &&
    customEnd &&
    /^\d{4}-\d{2}-\d{2}$/.test(customStart) &&
    /^\d{4}-\d{2}-\d{2}$/.test(customEnd) &&
    customStart <= customEnd
  ) {
    return { preset: "custom", startDate: customStart, endDate: customEnd };
  }

  if (preset === "last-month") {
    const prevStart = new Date(Date.UTC(year, month - 2, 1));
    const prevEnd = new Date(Date.UTC(year, month - 1, 0));
    const py = prevStart.getUTCFullYear();
    const pm = String(prevStart.getUTCMonth() + 1).padStart(2, "0");
    const pd = String(prevEnd.getUTCDate()).padStart(2, "0");
    return {
      preset: "last-month",
      startDate: `${py}-${pm}-01`,
      endDate: `${py}-${pm}-${pd}`,
    };
  }

  if (preset === "this-year") {
    return {
      preset: "this-year",
      startDate: `${yStr}-01-01`,
      endDate: `${yStr}-12-31`,
    };
  }

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    preset: "this-month",
    startDate: `${yStr}-${mStr}-01`,
    endDate: `${yStr}-${mStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

export default async function FinancePage({ searchParams }: FinancePageProps) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  const sp = await searchParams;
  const todayStr = getIstanbulTodayString();
  const range = resolveDateRange(todayStr, sp.preset, sp.start, sp.end);

  const rawType = (sp.type ?? "").toUpperCase();
  const typeFilter: "ALL" | "INCOME" | "EXPENSE" =
    rawType === "INCOME" || rawType === "EXPENSE" ? rawType : "ALL";
  const categoryFilter = sp.category?.trim() ?? "";
  const customerFilter = sp.customerId?.trim() ?? "";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const filter = {
    startDate: range.startDate,
    endDate: range.endDate,
    type: typeFilter,
    category: categoryFilter || undefined,
    customerId: customerFilter || undefined,
  };

  const [
    summary,
    transactions,
    monthlySeries,
    expenseBreakdown,
    customers,
    recurringData,
    periodLocks,
  ] = await Promise.all([
    getFinanceSummary(filter),
    listTransactions({ ...filter, page, pageSize: 20 }),
    getMonthlyCashflowSeries(6, todayStr),
    getExpenseByCategory({ startDate: range.startDate, endDate: range.endDate }),
    db.customer.findMany({
      where: { deletedAt: null },
      orderBy: { fullName: "asc" },
      take: 300,
      select: { id: true, fullName: true },
    }),
    listRecurringAndDraftExpenses(),
    listPeriodLocks(),
  ]);

  const initialModal =
    sp.new === "income"
      ? "income"
      : sp.new === "expense"
        ? "expense"
        : sp.new === "payment"
          ? "payment"
          : null;

  return (
    <FinancePageClient
      todayStr={todayStr}
      preset={range.preset}
      startDate={range.startDate}
      endDate={range.endDate}
      typeFilter={typeFilter}
      categoryFilter={categoryFilter}
      customerFilter={customerFilter}
      initialModal={initialModal}
      summary={summary}
      transactions={transactions}
      monthlySeries={monthlySeries}
      expenseBreakdown={expenseBreakdown}
      customers={customers}
      recurringRules={recurringData.rules}
      draftExpenses={recurringData.drafts}
      periodLocks={periodLocks}
    />
  );
}
