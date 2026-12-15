import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppointmentSettingsCard } from "@/components/settings/appointment-settings-card";
import { BusinessProfileForm } from "@/components/settings/business-profile-form";
import { PricingSettingsCard } from "@/components/settings/pricing-settings-card";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/server/dal/guards";
import { getBusinessProfileForUser } from "@/server/services/business-profile.service";
import { getOrCreatePricingSettings } from "@/server/services/pricing.service";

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

  const [profile, pricing] = await Promise.all([
    getBusinessProfileForUser(user),
    getOrCreatePricingSettings(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="İşletme Profili"
        description="Firma bilgilerinizi, banka IBAN numaranızı, randevu kapasitenizi ve fiyat tarifesini yönetin."
      />
      <BusinessProfileForm initialProfile={profile} />
      <PricingSettingsCard initialPricing={pricing} />
      <AppointmentSettingsCard initialProfile={profile} />
    </div>
  );
}
