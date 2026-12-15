import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BellRing } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Ödeme Takibi",
};

export default async function PaymentsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ödeme Takibi"
        description="Müşteri alacakları, vade durumları, kısmi tahsilat dağıtımları ve hatırlatmalar."
      />
      <EmptyState
        icon={BellRing}
        title="Bekleyen alacak kaydı yok"
        description="Alacak ve tahsilat dağıtımı (Allocation) modülü Faz 6 ile burada etkinleşecektir."
        actionLabel="Genel Bakışa Dön"
        actionHref="/dashboard"
      />
    </div>
  );
}
