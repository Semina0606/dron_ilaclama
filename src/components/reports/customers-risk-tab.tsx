"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Award, ChevronLeft, ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { Button } from "@/components/ui/button";
import { formatDecareTR } from "@/lib/date";
import type { CustomerRankRowDTO } from "@/server/services/reports.service";

const PAGE_SIZE = 10;

function CustomerRankTable({
  title,
  icon: Icon,
  rows,
  emptyTitle,
  highlightRisk,
}: {
  title: string;
  icon: typeof Award;
  rows: CustomerRankRowDTO[];
  emptyTitle: string;
  highlightRisk: boolean;
}) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <section className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex size-9 items-center justify-center rounded-[10px] ${
            highlightRisk
              ? "bg-[var(--danger-soft)] text-[var(--danger-ink)]"
              : "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
          }`}
        >
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <h3 className="text-base font-bold text-[var(--text)]">
          {title} ({rows.length})
        </h3>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={Icon}
          title={emptyTitle}
          description="Seçili dönem için görüntülenecek müşteri kaydı bulunmuyor."
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                  <th className="py-2 pr-3 font-semibold">Müşteri</th>
                  <th className="px-2 py-2 text-right font-semibold">Dönüm</th>
                  <th className="px-2 py-2 text-right font-semibold">Dönem Cirosu</th>
                  <th className="px-2 py-2 text-right font-semibold">
                    Ort. Ödeme Süresi
                  </th>
                  <th className="pl-2 py-2 text-right font-semibold">
                    Geciken Tutar
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {slice.map((row) => (
                  <tr key={row.customerId} className="hover:bg-[var(--surface-2)]">
                    <td className="py-2.5 pr-3">
                      <Link
                        href={`/dashboard/customers/${row.customerId}`}
                        className="font-semibold text-[var(--text)] hover:text-[var(--primary-ink)] hover:underline"
                      >
                        {row.customerName}
                      </Link>
                      <p className="text-xs text-[var(--text-muted)]">
                        {row.region}
                      </p>
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums">
                      {formatDecareTR(row.totalDecare)}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <MoneyText amount={row.totalTurnover} size="sm" align="right" />
                    </td>
                    <td className="px-2 py-2.5 text-right tabular-nums text-xs text-[var(--text-muted)]">
                      {row.avgPaymentDays !== null
                        ? `${row.avgPaymentDays} gün`
                        : "—"}
                    </td>
                    <td className="pl-2 py-2.5 text-right">
                      <MoneyText
                        amount={row.overdueAmount}
                        size="sm"
                        align="right"
                        tone={Number(row.overdueAmount) > 0 ? "negative" : "muted"}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2 text-xs text-[var(--text-muted)]">
              <span className="tabular-nums">
                Sayfa {safePage} / {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  <span>Önceki</span>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Sonraki</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

export function CustomersRiskTab({
  bestCustomers,
  riskyCustomers,
}: {
  bestCustomers: CustomerRankRowDTO[];
  riskyCustomers: CustomerRankRowDTO[];
}) {
  return (
    <div className="space-y-5">
      <CustomerRankTable
        title="En İyi Müşteriler (Ciro Sıralı)"
        icon={Award}
        rows={bestCustomers}
        emptyTitle="Dönem içinde ciro oluşturan müşteri yok"
        highlightRisk={false}
      />
      <CustomerRankTable
        title="Riskli & Açık Alacaklı Müşteriler"
        icon={AlertTriangle}
        rows={riskyCustomers}
        emptyTitle="Gecikmiş veya açık alacaklı müşteri yok"
        highlightRisk
      />
    </div>
  );
}
