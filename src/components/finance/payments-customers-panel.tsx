"use client";

import Link from "next/link";
import { HandCoins, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMoneyTR, formatPhoneTR } from "@/lib/format";

export interface PaymentCustomerRow {
  id: string;
  fullName: string;
  phone: string;
  region: string;
  balance: string;
  isAdvance: boolean;
}

interface PaymentsCustomersPanelProps {
  customers: PaymentCustomerRow[];
  onCollect: (customerId: string) => void;
  onAddCustomer: () => void;
}

export function PaymentsCustomersPanel({
  customers,
  onCollect,
  onAddCustomer,
}: PaymentsCustomersPanelProps) {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
            <Users className="size-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Kayıtlı Müşteriler &amp; Bakiyeler ({customers.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Müşteriler &amp; Tarlalar&apos;a eklediğiniz tüm kişiler henüz alacak oluşmamış olsa da burada listelenir.
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onAddCustomer} className="min-h-10 gap-1.5 rounded-xl">
          <UserPlus className="size-4" aria-hidden="true" />
          <span>Müşteri Ekle</span>
        </Button>
      </div>

      {customers.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-[var(--text-muted)]">
          Henüz kayıtlı müşteri yok. Sağ üstteki &quot;Müşteri Ekle&quot; butonuyla ilk kişiyi ekleyebilirsiniz.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/50 text-xs text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3 font-semibold">Müşteri</th>
                <th className="px-4 py-3 font-semibold">Telefon</th>
                <th className="px-4 py-3 font-semibold">Bölge</th>
                <th className="px-4 py-3 text-right font-semibold">Bakiye</th>
                <th className="px-5 py-3 text-right font-semibold">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--surface-2)]/30">
                  <td className="px-5 py-3 font-semibold text-[var(--text)]">
                    <Link href={`/dashboard/customers/${c.id}`} className="hover:underline">
                      {c.fullName}
                    </Link>
                  </td>
                  <td className="px-4 py-3 tabular-nums text-[var(--text-muted)]">
                    {formatPhoneTR(c.phone)}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-muted)]">
                    {c.region || "—"}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums-money">
                    <span
                      className={
                        c.isAdvance
                          ? "text-[var(--primary-ink)]"
                          : c.balance !== "0.00"
                            ? "text-[var(--accent-ink)]"
                            : "text-[var(--text-muted)]"
                      }
                    >
                      {c.isAdvance
                        ? `${formatMoneyTR(c.balance.replace(/^-/, ""))} avans`
                        : formatMoneyTR(c.balance)}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onCollect(c.id)}
                        className="min-h-9 gap-1.5 rounded-lg"
                      >
                        <HandCoins className="size-3.5" aria-hidden="true" />
                        <span>Tahsilat</span>
                      </Button>
                      <Link
                        href={`/dashboard/customers/${c.id}`}
                        className="inline-flex min-h-9 items-center rounded-lg px-2.5 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-soft)]/60"
                      >
                        Detay
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
