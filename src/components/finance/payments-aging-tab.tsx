"use client";

import Link from "next/link";
import { formatMoneyTR, formatPhoneTR } from "@/lib/format";
import type { ReceivablesAgingReportDTO } from "@/server/services/finance-reports.service";

export function PaymentsAgingTab({
  aging,
}: {
  aging: ReceivablesAgingReportDTO;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {(
          [
            ["0 – 30 Gün", aging.totals["0-30"], "text-[var(--text)]"],
            ["31 – 60 Gün", aging.totals["31-60"], "text-[var(--accent-ink)]"],
            ["61 – 90 Gün", aging.totals["61-90"], "text-[var(--accent-ink)]"],
            ["90+ Gün", aging.totals["90+"], "text-[var(--danger-ink)]"],
            ["Toplam Açık", aging.totals.grandTotal, "text-[var(--primary-ink)]"],
          ] as const
        ).map(([label, val, cls]) => (
          <div
            key={label}
            className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
          >
            <p className="text-xs text-[var(--text-muted)]">{label}</p>
            <p className={`mt-1 text-lg font-bold tabular-nums-money ${cls}`}>
              {formatMoneyTR(val)}
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
        {aging.customers.length === 0 ? (
          <p className="p-6 text-center text-sm text-[var(--text-muted)]">
            Yaşlandırmaya giren vadesi belirlenmiş açık alacak bulunmuyor.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3">Müşteri</th>
                  <th className="px-4 py-3 text-right">0–30 Gün</th>
                  <th className="px-4 py-3 text-right">31–60 Gün</th>
                  <th className="px-4 py-3 text-right">61–90 Gün</th>
                  <th className="px-4 py-3 text-right">90+ Gün</th>
                  <th className="px-4 py-3 text-right">Toplam</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {aging.customers.map((c) => (
                  <tr
                    key={c.customerId}
                    className="hover:bg-[var(--surface-2)]/50"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/customers/${c.customerId}`}
                        className="font-semibold text-[var(--text)] hover:underline"
                      >
                        {c.customerName}
                      </Link>
                      <p className="text-xs tabular-nums text-[var(--text-muted)]">
                        {formatPhoneTR(c.customerPhone)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money">
                      {formatMoneyTR(c.bucket0To30)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money">
                      {formatMoneyTR(c.bucket31To60)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money">
                      {formatMoneyTR(c.bucket61To90)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums-money text-[var(--danger-ink)]">
                      {formatMoneyTR(c.bucket90Plus)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums-money">
                      {formatMoneyTR(c.totalOpen)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
