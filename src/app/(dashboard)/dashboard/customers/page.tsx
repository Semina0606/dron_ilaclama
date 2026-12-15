import type { Metadata } from "next";
import { Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Müşteriler & Tarlalar",
};

export default async function CustomersPage() {
  await requireRole(["ADMIN", "OPERATOR"]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Müşteriler & Tarlalar"
        description="Müşteri rehberi, tarla dönüm bilgileri, ürün türü ve konum kayıtları."
      />
      <EmptyState
        icon={Users}
        title="Henüz müşteri yok"
        description="Müşteri ve tarla yönetimi modülü Faz 4 ile açıldığında ilk müşterinizi buradan ekleyebileceksiniz."
        actionLabel="Genel Bakışa Dön"
        actionHref="/dashboard"
      />
    </div>
  );
}
