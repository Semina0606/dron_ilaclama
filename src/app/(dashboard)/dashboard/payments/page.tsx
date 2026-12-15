import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  PaymentsPageClient,
  type PaymentsTab,
} from "@/components/finance/payments-page-client";
import { db } from "@/lib/db";
import { getIstanbulTodayString } from "@/lib/date";
import { getCurrentUser } from "@/server/dal/guards";
import { listReceivables } from "@/server/services/finance-query.service";
import {
  getReceivablesAgingReport,
  listChecksReport,
} from "@/server/services/finance-reports.service";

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
    sp.tab === "aging" || sp.tab === "checks" ? sp.tab : "receivables";
  const rawStatus = (sp.status ?? "OPEN").toUpperCase();
  const initialStatusFilter = ["OPEN", "OVERDUE", "AT_HARVEST", "PAID", "ALL"].includes(
    rawStatus,
  )
    ? rawStatus
    : "OPEN";

  const [receivables, aging, checks, customers] = await Promise.all([
    listReceivables({ statusFilter: "ALL", limit: 300 }),
    getReceivablesAgingReport(),
    listChecksReport("ALL"),
    db.customer.findMany({
      where: { deletedAt: null },
      orderBy: { fullName: "asc" },
      take: 300,
      select: { id: true, fullName: true },
    }),
  ]);

  return (
    <PaymentsPageClient
      todayStr={getIstanbulTodayString()}
      initialTab={initialTab}
      initialStatusFilter={initialStatusFilter}
      receivables={receivables}
      aging={aging}
      checks={checks}
      customers={customers}
    />
  );
}
