import type { Metadata } from "next";
import { CalendarClock } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getIstanbulGreeting } from "@/lib/format";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Randevularım",
};

export default async function PortalHomePage() {
  const user = await requireRole(["CUSTOMER"]);
  const greeting = getIstanbulGreeting();
  const firstName = (user.name || user.email).split(/\s+/)[0] ?? "Müşteri";

  return (
    <div className="space-y-6">
      <section className="hero-surface rounded-[var(--radius-card)] p-6 shadow-[var(--shadow)]">
        <div className="relative z-10">
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-[28px]">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--sidebar-text)] sm:text-base">
            Tarlalarınıza ait ilaçlama randevularınızı ve durumlarını buradan
            takip edebilirsiniz.
          </p>
        </div>
      </section>

      <PageHeader
        title="Randevularım"
        description="Onay bekleyen, planlı ve tamamlanan dron ilaçlama randevularınız."
      />

      <EmptyState
        icon={CalendarClock}
        title="Henüz randevunuz yok"
        description="Planlanan ilaçlama randevularınız oluşturulduğunda burada tarih ve tarla bilgisiyle birlikte listelenecektir."
      />
    </div>
  );
}
