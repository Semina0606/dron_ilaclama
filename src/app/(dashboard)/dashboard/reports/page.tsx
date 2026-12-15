import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentUser } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Raporlar & Sezon",
};

export default async function ReportsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Raporlar & Sezon"
        description="Sezonluk kârlılık, dönüm başı maliyet analizi, PDF ve Excel dışa aktarımları."
      />
      <EmptyState
        icon={BarChart3}
        title="Henüz rapor verisi yok"
        description="Sezon raporları, dönem kapatma ve PDF/Excel çıktıları Faz 7 ile burada aktifleşecektir."
        actionLabel="Genel Bakışa Dön"
        actionHref="/dashboard"
      />
    </div>
  );
}
