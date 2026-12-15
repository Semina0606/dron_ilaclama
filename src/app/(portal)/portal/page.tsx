import type { Metadata } from "next";
import { CalendarClock, CheckCircle2 } from "lucide-react";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Müşteri Portalı",
};

export default async function PortalHomePage() {
  const user = await requireRole(["CUSTOMER"]);

  return (
    <div className="space-y-6">
      <section
        className="rounded-[var(--radius-card)] p-6 text-white shadow-[var(--shadow)]"
        style={{ background: "var(--grad-brand)" }}
      >
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
          Hoş geldiniz, {user.name || user.email}
        </h1>
        <p className="mt-2 text-sm text-white/90 sm:text-base">
          Randevularınız ve ödeme özetleriniz burada yalnızca size özel olarak
          listelenecektir.
        </p>
      </section>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--info-soft)] text-[var(--info-ink)]">
              <CalendarClock className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Randevularım</h2>
              <p className="text-sm text-[var(--text-muted)]">
                Aktif ilaçlama randevularınız Faz 4 ile burada açılacaktır.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
              <CheckCircle2 className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Ödeme Özeti</h2>
              <p className="text-sm text-[var(--text-muted)]">
                Alacak ve tahsilat geçmişiniz Faz 6 ile burada görüntülenecektir.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
