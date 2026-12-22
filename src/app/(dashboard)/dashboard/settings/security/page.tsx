import type { Metadata } from "next";
import { AccountLogoutCard } from "@/components/settings/account-logout-card";
import { ActiveSessionsCard } from "@/components/settings/active-sessions-card";
import { ChangePasswordCard } from "@/components/settings/change-password-card";
import { TwoFactorCard } from "@/components/settings/two-factor-card";
import { requireRole } from "@/server/dal/guards";
import { listActiveSessions } from "@/server/services/security.service";

export const metadata: Metadata = {
  title: "Güvenlik Ayarları",
};

export default async function SecuritySettingsPage() {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const sessions = user.sessionId
    ? await listActiveSessions({
        userId: user.id,
        currentSessionId: user.sessionId,
      })
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
          Güvenlik Ayarları
        </h1>
        <p className="text-sm text-[var(--text-muted)] sm:text-base">
          Şifrenizi güncelleyin, iki adımlı doğrulamayı yönetin ve açık
          oturumlarınızı denetleyin.
        </p>
      </div>

      <ChangePasswordCard />
      <TwoFactorCard
        enabled={Boolean(user.twoFactorEnabled)}
        userRole={user.role}
      />
      <ActiveSessionsCard sessions={sessions} />
      <AccountLogoutCard email={user.email} role={user.role} />
    </div>
  );
}
