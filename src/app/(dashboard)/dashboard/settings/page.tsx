import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppointmentSettingsCard } from "@/components/settings/appointment-settings-card";
import { BusinessProfileForm } from "@/components/settings/business-profile-form";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/server/dal/guards";
import { getBusinessProfileForUser } from "@/server/services/business-profile.service";

export const metadata: Metadata = {
  title: "Ayarlar — İşletme Profili",
};

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard/settings/security");
  }

  const profile = await getBusinessProfileForUser(user);

  return (
    <div className="space-y-6">
      <PageHeader
        title="İşletme Profili"
        description="Firma bilgilerinizi, banka IBAN numaranızı, SMS imzanızı ve logonuzu yönetin."
      />
      <BusinessProfileForm initialProfile={profile} />
      <AppointmentSettingsCard initialProfile={profile} />
    </div>
  );
}
