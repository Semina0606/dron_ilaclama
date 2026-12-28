import type { Metadata } from "next";
import { CreditCard, FileText } from "lucide-react";
import { PortalPaymentNoticeCard } from "@/components/portal/portal-payment-notice-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { db } from "@/lib/db";
import { formatDateTR } from "@/lib/date";
import { PAYMENT_METHOD_LABELS } from "@/lib/finance-constants";
import { formatMoneyTR } from "@/lib/format";
import { getEffectiveOrganizationId, requireRole } from "@/server/dal/guards";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import { getPortalCustomerPaymentsData } from "@/server/services/portal-payments.service";

export const metadata: Metadata = {
  title: "Ödemelerim",
};

export default async function PortalPaymentsPage() {
  const user = await requireRole(["CUSTOMER"]);
  const data = await getPortalCustomerPaymentsData(user.id);

  if (!data) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Ödemelerim"
          description="Alacak bakiyeniz, yaklaşan vadeleriniz ve tahsilat makbuzlarınız."
        />
        <EmptyState
          icon={CreditCard}
          title="Müşteri profili henüz bağlanmadı"
          description="İşletme tarafından hesabınız eşleştirildiğinde ödeme ve ekstre kayıtlarınız burada görünür."
        />
      </div>
    );
  }

  const { customerId, statement, receipts } = data;
  const defaultOrganizationId = getEffectiveOrganizationId(user);
  const [profile, organizations] = await Promise.all([
    getOrCreateBusinessProfile().catch(() => null),
    db.organization.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: 100,
      select: {
        id: true,
        name: true,
        users: {
          where: { role: "ADMIN", isActive: true },
          orderBy: { createdAt: "asc" },
          take: 1,
          select: { name: true },
        },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Ödemelerim"
        description="Alacak bakiyeniz, cari ekstreniz ve tahsilat makbuzlarınız."
        actions={
          <a
            href={`/api/pdf/customers/${customerId}/statement`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-input)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--on-primary)] transition-opacity hover:opacity-90"
          >
            <FileText className="size-4" aria-hidden="true" />
            <span>PDF Ekstre İndir</span>
          </a>
        }
      />

      {statement ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Toplam Borç</p>
            <p className="mt-1 text-lg font-bold tabular-nums-money text-[var(--text)]">
              {formatMoneyTR(statement.totalReceivables)}
            </p>
          </div>
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Toplam Ödeme</p>
            <p className="mt-1 text-lg font-bold tabular-nums-money text-[var(--primary-ink)]">
              {formatMoneyTR(statement.totalPayments)}
            </p>
          </div>
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs text-[var(--text-muted)]">
              {statement.isAdvance ? "Avans Bakiyesi" : "Kalan Bakiye"}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums-money text-[var(--accent-ink)]">
              {formatMoneyTR(
                statement.isAdvance
                  ? statement.balance.replace(/^-/, "")
                  : statement.balance,
              )}
            </p>
          </div>
        </div>
      ) : null}

      <PortalPaymentNoticeCard
        organizations={organizations.map((org) => ({
          id: org.id,
          name: org.name,
          managerName: org.users[0]?.name ?? null,
        }))}
        defaultOrganizationId={defaultOrganizationId}
        iban={profile?.iban ?? null}
      />

      {receipts.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="Henüz tahsilat kaydı bulunmuyor"
          description="Yaptığınız ödemelere ait tahsilat makbuzları burada listelenecektir."
        />
      ) : (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text)]">
            Tahsilat Makbuzlarım
          </h2>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/50 text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tarih</th>
                  <th className="px-4 py-3 font-semibold">Yöntem</th>
                  <th className="px-4 py-3 font-semibold">Açıklama</th>
                  <th className="px-4 py-3 text-right font-semibold">Tutar</th>
                  <th className="px-4 py-3 text-right font-semibold">Makbuz</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {receipts.map((tx) => (
                  <tr key={tx.id}>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {formatDateTR(tx.date)}
                    </td>
                    <td className="px-4 py-3">
                      {PAYMENT_METHOD_LABELS[tx.method]}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {tx.description || "Tahsilat"}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums-money text-[var(--primary-ink)]">
                      {formatMoneyTR(tx.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={`/api/pdf/transactions/${tx.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
                      >
                        <FileText className="size-3.5" aria-hidden="true" />
                        <span>PDF</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
