import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck, Users } from "lucide-react";
import { requireRole } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Genel Bakış",
};

export default async function DashboardHomePage() {
  const user = await requireRole(["ADMIN", "OPERATOR"]);

  return (
    <div className="space-y-6">
      <section
        className="rounded-[var(--radius-card)] p-6 text-white shadow-[var(--shadow)]"
        style={{ background: "var(--grad-brand)" }}
      >
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
          Hoş geldiniz, {user.name || user.email}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-white/90 sm:text-base">
          DROTAR yönetim paneline güvenli oturumla giriş yaptınız. Hesap
          güvenliğinizi ve ekip erişimlerini aşağıdaki bağlantılardan
          yönetebilirsiniz.
        </p>
      </section>

      <div className="grid gap-5 sm:grid-cols-2">
        <Link
          href="/dashboard/settings/security"
          className="group rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] transition-transform duration-150 hover:-translate-y-0.5"
        >
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Güvenlik Ayarları</h2>
              <p className="text-sm text-[var(--text-muted)]">
                Şifre, iki adımlı doğrulama (2FA) ve aktif oturumlar
              </p>
            </div>
          </div>
        </Link>

        {user.role === "ADMIN" ? (
          <Link
            href="/dashboard/settings/users"
            className="group rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] transition-transform duration-150 hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--info-soft)] text-[var(--info-ink)]">
                <Users className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold">Kullanıcı Yönetimi</h2>
                <p className="text-sm text-[var(--text-muted)]">
                  Operatör ekle, rol değiştir ve hesap erişimlerini yönet
                </p>
              </div>
            </div>
          </Link>
        ) : null}
      </div>
    </div>
  );
}
