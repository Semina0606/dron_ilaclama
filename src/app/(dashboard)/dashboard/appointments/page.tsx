import type { Metadata } from "next";
import { AppointmentsPageClient } from "@/components/appointments/appointments-page-client";
import { getIstanbulTodayString } from "@/lib/date";
import { requireRole } from "@/server/dal/guards";
import {
  listActiveCustomersForSelect,
  listAppointments,
  listAppointmentsForMonth,
  listBlockedDates,
} from "@/server/services/appointment-query.service";

export const metadata: Metadata = {
  title: "Randevular",
};

interface AppointmentsPageProps {
  searchParams: Promise<{
    view?: string;
    status?: string;
    page?: string;
    month?: string;
    new?: string;
  }>;
}

export default async function AppointmentsPage({
  searchParams,
}: AppointmentsPageProps) {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const sp = await searchParams;
  const view = sp.view === "calendar" ? "calendar" : "list";
  const status = sp.status?.trim() ?? "";
  const page = Number.parseInt(sp.page ?? "1", 10) || 1;
  const defaultMonth = getIstanbulTodayString().slice(0, 7);
  const month =
    sp.month && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : defaultMonth;

  const [listData, calendarItems, blockedDates, customers] = await Promise.all([
    listAppointments({ page, pageSize: 20, status }),
    listAppointmentsForMonth(month),
    listBlockedDates(),
    listActiveCustomersForSelect(),
  ]);

  return (
    <AppointmentsPageClient
      listData={listData}
      calendarItems={calendarItems}
      blockedDates={blockedDates}
      customers={customers}
      initialView={view}
      initialStatus={status}
      initialMonth={month}
      openNewOnLoad={sp.new === "1"}
      userRole={user.role}
    />
  );
}
