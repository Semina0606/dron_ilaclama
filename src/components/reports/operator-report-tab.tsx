"use client";

import Decimal from "decimal.js";
import { useState } from "react";
import { Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { Input } from "@/components/ui/input";
import { formatDecareTR } from "@/lib/date";
import type { OperatorReportRowDTO } from "@/server/services/reports.service";

function parseRate(raw: string): Decimal {
  const clean = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return new Decimal(0);
  return new Decimal(clean);
}

export function OperatorReportTab({
  operators,
}: {
  operators: OperatorReportRowDTO[];
}) {
  const [ratePerDecare, setRatePerDecare] = useState("");
  const [ratePerHour, setRatePerHour] = useState("");

  if (operators.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Operatör verisi bulunamadı"
        description="Seçili tarih aralığında tamamlanmış operasyon kaydı bulunmuyor."
      />
    );
  }

  const decRate = parseRate(ratePerDecare);
  const hrRate = parseRate(ratePerHour);
  const showBonus = decRate.gt(0) || hrRate.gt(0);

  return (
    <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Operatör Performans & Prim Simülasyonu (ADMIN)
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            İsteğe bağlı olarak dönüm veya saat başı birim ücret girip prim
            hesaplayabilirsiniz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="space-y-1">
            <label htmlFor="op-bonus-dec" className="text-[11px] font-semibold">
              Dönüm Başı Prim (₺)
            </label>
            <Input
              id="op-bonus-dec"
              className="w-32"
              inputMode="decimal"
              value={ratePerDecare}
              onChange={(e) => setRatePerDecare(e.target.value)}
              placeholder="0,00"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="op-bonus-hr" className="text-[11px] font-semibold">
              Saat Başı Ücret (₺)
            </label>
            <Input
              id="op-bonus-hr"
              className="w-32"
              inputMode="decimal"
              value={ratePerHour}
              onChange={(e) => setRatePerHour(e.target.value)}
              placeholder="0,00"
            />
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
              <th className="py-2.5 pr-3 font-semibold">Operatör</th>
              <th className="px-2 py-2.5 text-right font-semibold">Operasyon</th>
              <th className="px-2 py-2.5 text-right font-semibold">İşlenen Dönüm</th>
              <th className="px-2 py-2.5 text-right font-semibold">Çalışılan Saat</th>
              <th className="px-2 py-2.5 text-right font-semibold">Ciro</th>
              {showBonus ? (
                <th className="pl-2 py-2.5 text-right font-semibold">
                  Hesaplanan Prim
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {operators.map((op) => {
              const bonus = new Decimal(op.totalDecare)
                .mul(decRate)
                .plus(new Decimal(op.totalHours).mul(hrRate))
                .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
                .toFixed(2);
              return (
                <tr key={op.operatorId} className="hover:bg-[var(--surface-2)]">
                  <td className="py-3 pr-3 font-semibold text-[var(--text)]">
                    {op.operatorName}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums">
                    {op.operationCount}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums">
                    {formatDecareTR(op.totalDecare)}
                  </td>
                  <td className="px-2 py-3 text-right tabular-nums">
                    {op.totalHours} sa
                  </td>
                  <td className="px-2 py-3 text-right">
                    <MoneyText amount={op.totalRevenue} size="sm" align="right" />
                  </td>
                  {showBonus ? (
                    <td className="pl-2 py-3 text-right">
                      <MoneyText
                        amount={bonus}
                        size="sm"
                        align="right"
                        tone="positive"
                      />
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
