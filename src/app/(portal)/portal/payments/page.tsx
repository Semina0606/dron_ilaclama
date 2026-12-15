import type { Metadata } from "next";
import { CreditCard } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Ödemelerim",
};

export default async function PortalPaymentsPage() {
  await requireRole(["CUSTOMER"]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ödemelerim"
        description="Alacak bakiyeniz, yaklaşan vadeleriniz ve tahsilat geçmişiniz."
      />

      <EmptyState
        icon={CreditCard}
        title="Ödeme kaydı bulunmuyor"
        description="Tamamlanan ilaçlama operasyonlarınıza ait bakiye ve ödeme geçmişiniz burada görüntülenecektir."
      />
    </div>
  );
}
