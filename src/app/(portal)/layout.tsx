import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { PortalShell } from "@/components/layout/PortalShell";
import { getCurrentUser, isMaintenanceMode } from "@/server/dal/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (isMaintenanceMode() && user.role !== "ADMIN") {
    redirect("/bakim");
  }
  if (user.role !== "CUSTOMER") {
    redirect("/dashboard");
  }

  return (
    <PortalShell userName={user.name || user.email}>{children}</PortalShell>
  );
}
