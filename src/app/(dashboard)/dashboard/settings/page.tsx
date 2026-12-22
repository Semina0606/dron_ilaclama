import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountLogoutCard } from "@/components/settings/account-logout-card";
import { AppointmentSettingsCard } from "@/components/settings/appointment-settings-card";
import { BusinessProfileForm } from "@/components/settings/business-profile-form";
import { PricingSettingsCard } from "@/components/settings/pricing-settings-card";
import { SeasonSettingsCard } from "@/components/settings/season-settings-card";
import { WeatherSettingsCard } from "@/components/settings/weather-settings-card";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/server/dal/guards";
import { getBusinessProfileForUser } from "@/server/services/business-profile.service";
import { getOrCreatePricingSettings } from "@/server/services/pricing.service";
import { getSeasonSettings } from "@/server/services/season-followup.service";
import { getWeatherSettings } from "@/server/services/weather.service";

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

  const [profile, pricing, weatherSettings, seasonSettings] = await Promise.all([
    getBusinessProfileForUser(user),
    getOrCreatePricingSettings(),
    getWeatherSettings(),
    getSeasonSettings(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="İşletme Profili"
        description="Firma bilgilerinizi, banka IBAN numaranızı, randevu kapasitenizi, sezon ayarlarını, hava eşiklerini ve fiyat tarifesini yönetin."
      />
      <BusinessProfileForm initialProfile={profile} />
      <PricingSettingsCard initialPricing={pricing} />
      <AppointmentSettingsCard initialProfile={profile} />
      <SeasonSettingsCard initialSettings={seasonSettings} />
      <WeatherSettingsCard initialSettings={weatherSettings} />
      <AccountLogoutCard email={user.email} role={user.role} />
    </div>
  );
}
