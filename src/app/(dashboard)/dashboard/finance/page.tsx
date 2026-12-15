import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Wallet } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Gelir & Gider",
};

export default async function FinancePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gelir & Gider"
        description="Tahsilatlar, yakıt, ilaç, bakım giderleri ve ön muhasebe hareketleri."
      />
      <EmptyState
        icon={Wallet}
        title="Henüz gelir veya gider hareketi yok"
        description="Gelir-gider kayıtları, kasa/banka takibi ve Excel dışa aktarımı Faz 6 ile burada açılacaktır."
        actionLabel="Genel Bakışa Dön"
        actionHref="/dashboard"
      />
    </div>
  );
}
