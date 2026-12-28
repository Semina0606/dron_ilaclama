import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getCurrentUser, getEffectiveOrganizationId, isMaintenanceMode } from "@/server/dal/guards";
import { countPendingAppointments } from "@/server/services/appointment-query.service";
import {
  countUnreadInAppNotifications,
  listUserInAppNotifications,
} from "@/server/services/in-app-notification.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role === "CUSTOMER") {
    redirect(isMaintenanceMode() ? "/bakim" : "/portal");
  }
  if (isMaintenanceMode() && user.role !== "ADMIN") {
    redirect("/bakim");
  }

  const organizationId = getEffectiveOrganizationId(user);
  const [pendingAppointments, unreadCount, notifications] = await Promise.all([
    countPendingAppointments(organizationId).catch(() => 0),
    countUnreadInAppNotifications(user.id).catch(() => 0),
    listUserInAppNotifications(user.id, 15).catch(() => []),
  ]);

  return (
    <DashboardShell
      user={{
        name: user.name ?? "",
        email: user.email,
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword),
      }}
      pendingAppointments={pendingAppointments}
      notificationCount={unreadCount}
      notifications={notifications}
    >
      {children}
    </DashboardShell>
  );
}
