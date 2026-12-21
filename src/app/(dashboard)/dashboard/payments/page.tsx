import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  PaymentsPageClient,
  type PaymentsTab,
} from "@/components/finance/payments-page-client";
import { db } from "@/lib/db";
import { getIstanbulTodayString } from "@/lib/date";
import { getCurrentUser } from "@/server/dal/guards";
import {
  getPaymentsOverviewTotals,
  listReceivables,
} from "@/server/services/finance-query.service";
import {
  getReceivablesAgingReport,
  listChecksReport,
} from "@/server/services/finance-reports.service";
import { listNotificationLogs } from "@/server/services/notification.service";
import { getBusinessNotificationContext } from "@/server/services/payment-reminder.service";

export const metadata: Metadata = {
  title: "Ödeme Takibi",
};

interface PaymentsPageProps {
  searchParams: Promise<{
    tab?: string;
    status?: string;
  }>;
}

export default async function PaymentsPage({
  searchParams,
}: PaymentsPageProps) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  const sp = await searchParams;
  const initialTab: PaymentsTab =
    sp.tab === "aging" || sp.tab === "checks" || sp.tab === "history"
      ? sp.tab
      : "receivables";
  const rawStatus = (sp.status ?? "OPEN").toUpperCase();
  const initialStatusFilter = [
    "OPEN",
    "OVERDUE",
    "DUE_7_DAYS",
    "AT_HARVEST",
    "PAID",
    "ALL",
  ].includes(rawStatus)
    ? rawStatus
    : "OPEN";

  const todayStr = getIstanbulTodayString();
  const [receivables, aging, checks, customers, businessContext, initialLogs] =
    await Promise.all([
      listReceivables({ statusFilter: "ALL", limit: 300 }),
      getReceivablesAgingReport(),
      listChecksReport("ALL"),
      db.customer.findMany({
        where: { deletedAt: null },
        orderBy: { fullName: "asc" },
        take: 300,
        select: { id: true, fullName: true },
      }),
      getBusinessNotificationContext(),
      listNotificationLogs({ page: 1, pageSize: 20 }),
    ]);

  const totals = await getPaymentsOverviewTotals(receivables, todayStr);

  return (
    <PaymentsPageClient
      todayStr={todayStr}
      initialTab={initialTab}
      initialStatusFilter={initialStatusFilter}
      totals={totals}
      receivables={receivables}
      aging={aging}
      checks={checks}
      customers={customers}
      businessContext={businessContext}
      initialLogs={initialLogs}
    />
  );
}
