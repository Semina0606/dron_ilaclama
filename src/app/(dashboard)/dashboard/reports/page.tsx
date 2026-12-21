import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ReportsPageClient } from "@/components/reports/reports-page-client";
import { getIstanbulTodayString } from "@/lib/date";
import { getCurrentUser } from "@/server/dal/guards";
import { getAdminReportsDashboard } from "@/server/services/reports.service";
import { getSeasonSummary } from "@/server/services/season-followup.service";

export const metadata: Metadata = {
  title: "Raporlar & Sezon",
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  const sp = await searchParams;
  const todayStr = getIstanbulTodayString();
  const seasonSummary = await getSeasonSummary(todayStr);

  const rawStart = typeof sp.startDate === "string" ? sp.startDate.trim() : "";
  const rawEnd = typeof sp.endDate === "string" ? sp.endDate.trim() : "";
  const startDate = ISO_DATE_RE.test(rawStart)
    ? rawStart
    : seasonSummary.seasonStart;
  const endDate = ISO_DATE_RE.test(rawEnd) ? rawEnd : todayStr;
  const normalizedStart = startDate <= endDate ? startDate : endDate;

  const report = await getAdminReportsDashboard(
    { startDate: normalizedStart, endDate },
    user,
  );

  return <ReportsPageClient report={report} seasonSummary={seasonSummary} />;
}
