import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileSpreadsheet, Mail, ShieldCheck, User } from "lucide-react";
import { AccountLogoutCard } from "@/components/settings/account-logout-card";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { requireRole, resolveCustomerIdByUserId } from "@/server/dal/guards";

export const metadata: Metadata = {
  title: "Profilim",
};

export default async function PortalProfilePage() {
  const user = await requireRole(["CUSTOMER"]);
  const customerId = await resolveCustomerIdByUserId(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profil"
        description="Müşteri portalı hesap bilgileriniz ve KVKK veri haklarınız."
      />

      <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
              <User className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-[var(--text)]">
                {user.name || "Müşteri Hesabı"}
              </h2>
              <p className="text-sm text-[var(--text-muted)]">
                Kayıtlı Müşteri Portalı Kullanıcısı
              </p>
            </div>
          </div>
          <StatusBadge variant="completed" label="Aktif Hesap" />
        </div>

        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="rounded-[14px] bg-[var(--surface-2)]/60 p-4">
            <dt className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <Mail className="size-4" aria-hidden="true" />
              E-posta Adresi
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[var(--text)]">
              {user.email}
            </dd>
          </div>

          <div className="rounded-[14px] bg-[var(--surface-2)]/60 p-4">
            <dt className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
              <ShieldCheck className="size-4" aria-hidden="true" />
              Hesap Güvenliği
            </dt>
            <dd className="mt-1 text-sm font-semibold text-[var(--text)]">
              Güvenli oturum aktif
            </dd>
          </div>
        </dl>

        {customerId ? (
          <div className="mt-6 border-t border-[var(--border)] pt-5">
            <h3 className="text-sm font-bold text-[var(--text)]">
              KVKK Kişisel Veri Dışa Aktarımı
            </h3>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              6698 sayılı KVKK kapsamında kayıtlı kişisel, tarla, randevu ve
              ödeme verilerinizi indirebilirsiniz.{" "}
              <Link
                href="/kvkk"
                className="font-semibold text-[var(--primary-ink)] underline underline-offset-4"
              >
                Aydınlatma Metnini Oku
              </Link>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={`/api/customers/${encodeURIComponent(customerId)}/kvkk-export?format=json`}
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
              >
                <Download className="size-4" aria-hidden="true" />
                <span>Verilerimi JSON Olarak İndir</span>
              </a>
              <a
                href={`/api/customers/${encodeURIComponent(customerId)}/kvkk-export?format=xlsx`}
                className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
              >
                <FileSpreadsheet className="size-4" aria-hidden="true" />
                <span>Verilerimi Excel Olarak İndir</span>
              </a>
            </div>
          </div>
        ) : null}
      </section>

      <AccountLogoutCard email={user.email} role={user.role} />
    </div>
  );
}
