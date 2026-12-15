import type { Metadata } from "next";
import { Crosshair } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "İlaçlama Operasyonları",
};

export default async function OperationsPage() {
  await requireRole(["ADMIN", "OPERATOR"]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="İlaçlama Operasyonları"
        description="Dönüm hesapları, dron uçuş kayıtları, ilaç dozajları ve operasyon makbuzları."
      />
      <EmptyState
        icon={Crosshair}
        title="Henüz operasyon kaydı yok"
        description="İlaçlama operasyonları ve otomatik alacak oluşturma akışı Faz 5 ile burada yer alacaktır."
        actionLabel="Genel Bakışa Dön"
        actionHref="/dashboard"
      />
    </div>
  );
}
