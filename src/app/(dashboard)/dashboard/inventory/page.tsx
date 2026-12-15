import type { Metadata } from "next";
import { Package } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Filo & Stok",
};

export default async function InventoryPage() {
  await requireRole(["ADMIN", "OPERATOR"]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Filo & Stok"
        description="Dron filosu, batarya döngüleri, bakım kayıtları ve ilaç stok yönetimi."
      />
      <EmptyState
        icon={Package}
        title="Henüz filo veya stok kaydı yok"
        description="Dron filosu ve kimyasal ilaç stok hareketleri Faz 5 ile burada takip edilecektir."
        actionLabel="Genel Bakışa Dön"
        actionHref="/dashboard"
      />
    </div>
  );
}
