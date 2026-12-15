import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Randevular",
};

export default async function AppointmentsPage() {
  await requireRole(["ADMIN", "OPERATOR"]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Randevular"
        description="Tarla ilaçlama randevu takvimi, kapasite yönetimi ve onay akışı."
      />
      <EmptyState
        icon={CalendarDays}
        title="Henüz randevu kaydı yok"
        description="Randevu takvimi ve halktan gelen randevu talepleri Faz 4 ile burada yönetilecektir."
        actionLabel="Genel Bakışa Dön"
        actionHref="/dashboard"
      />
    </div>
  );
}
