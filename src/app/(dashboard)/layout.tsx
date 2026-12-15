import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { getCurrentUser } from "@/server/dal/guards";
import { countPendingAppointments } from "@/server/services/appointment-query.service";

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
    redirect("/portal");
  }

  const pendingAppointments = await countPendingAppointments().catch(() => 0);

  return (
    <DashboardShell
      user={{
        name: user.name ?? "",
        email: user.email,
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword),
      }}
      pendingAppointments={pendingAppointments}
      notificationCount={0}
    >
      {children}
    </DashboardShell>
  );
}
