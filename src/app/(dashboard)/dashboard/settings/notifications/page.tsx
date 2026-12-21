import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MessageTemplatesEditor } from "@/components/settings/message-templates-editor";
import { ReminderSettingsCard } from "@/components/settings/reminder-settings-card";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/server/dal/guards";
import {
  getOrCreateReminderSettings,
  listMessageTemplates,
} from "@/server/services/notification-settings.service";
import { getBusinessNotificationContext } from "@/server/services/payment-reminder.service";

export const metadata: Metadata = {
  title: "Bildirim ve Şablon Ayarları",
};

export default async function NotificationSettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard/settings/security");
  }

  const [settings, templates, businessContext] = await Promise.all([
    getOrCreateReminderSettings(),
    listMessageTemplates(),
    getBusinessNotificationContext(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bildirim & Mesaj Şablonları"
        description="Otomatik ödeme ve randevu hatırlatma günleri, sessiz saat aralığı ve SMS/E-posta/WhatsApp şablonları."
      />
      <ReminderSettingsCard initial={settings} />
      <MessageTemplatesEditor
        initialTemplates={templates}
        businessContext={businessContext}
      />
    </div>
  );
}
