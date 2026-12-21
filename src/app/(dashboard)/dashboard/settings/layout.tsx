import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { SettingsNav } from "@/components/settings/settings-nav";
import { getCurrentUser } from "@/server/dal/guards";

export default async function SettingsLayout({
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

  return (
    <div className="space-y-6">
      <SettingsNav role={user.role} />
      {children}
    </div>
  );
}
