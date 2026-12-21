"use client";

import { useState } from "react";
import { BarChart3, ChevronLeft, ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { formatDecareTR } from "@/lib/date";
import type { ProfitabilityBreakdownRowDTO } from "@/lib/report-math";
import type {
  AdminReportsDashboardDTO,
  BreakdownDimension,
} from "@/server/services/reports.service";

const DIM_OPTIONS = [
  { value: "customer", label: "Müşteri" },
  { value: "region", label: "Bölge" },
  { value: "crop", label: "Ürün" },
  { value: "drone", label: "Dron" },
  { value: "operator", label: "Operatör" },
] as const;

const PAGE_SIZE = 10;

export function ProfitabilityTab({
  report,
}: {
  report: AdminReportsDashboardDTO;
}) {
  const [dimension, setDimension] = useState<BreakdownDimension>("customer");
  const [page, setPage] = useState(1);

  const rows: ProfitabilityBreakdownRowDTO[] = report.breakdowns[dimension];
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Dönem Geliri / Gideri
          </p>
          <MoneyText amount={report.summary.financeIncome} size="lg" tone="positive" />
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            Gider: <MoneyText amount={report.summary.financeExpense} size="sm" />
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Net Kâr & Marj
          </p>
          <MoneyText amount={report.summary.financeNet} size="lg" />
          <p className="mt-1 text-xs font-semibold tabular-nums text-[var(--info-ink)]">
            Marj: %{report.summary.financeMarginPercent.replace(".", ",")}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Dönüm Başına Gelir / Maliyet
          </p>
          <MoneyText amount={report.summary.revenuePerDecare} size="lg" />
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            Maliyet: <MoneyText amount={report.summary.costPerDecare} size="sm" />
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Saat Başına Gelir
          </p>
          <MoneyText amount={report.summary.revenuePerHour} size="lg" />
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            {formatDecareTR(report.summary.totalDecare)} da ·{" "}
            {report.summary.totalHours} sa
          </p>
        </div>
      </div>

      <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[var(--text)]">
            Kârlılık Kırılımı
          </h2>
          <SegmentedControl
            ariaLabel="Kırılım boyutu"
            options={DIM_OPTIONS}
            value={dimension}
            onChange={(val) => {
              setDimension(val);
              setPage(1);
            }}
          />
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="Bu dönemde tamamlanan operasyon yok"
            description="Seçili tarih aralığında tamamlanmış ilaçlama kaydı bulunmadığı için kârlılık kırılımı oluşmadı."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs text-[var(--text-muted)]">
                    <th className="py-2.5 pr-3 font-semibold">Kırılım</th>
                    <th className="px-2 py-2.5 text-right font-semibold">İş</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Dönüm</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Gelir</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Maliyet</th>
                    <th className="px-2 py-2.5 text-right font-semibold">Net Kâr</th>
                    <th className="pl-2 py-2.5 text-right font-semibold">Marj</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {pageRows.map((row) => (
                    <tr key={row.key} className="hover:bg-[var(--surface-2)]">
                      <td className="py-3 pr-3 font-semibold text-[var(--text)]">
                        {row.label}
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums">
                        {row.operationCount}
                      </td>
                      <td className="px-2 py-3 text-right tabular-nums">
                        {formatDecareTR(row.decare)}
                      </td>
                      <td className="px-2 py-3 text-right">
                        <MoneyText amount={row.revenue} size="sm" align="right" />
                      </td>
                      <td className="px-2 py-3 text-right">
                        <MoneyText
                          amount={row.allocatedCost}
                          size="sm"
                          align="right"
                          tone="muted"
                        />
                      </td>
                      <td className="px-2 py-3 text-right">
                        <MoneyText
                          amount={row.netProfit}
                          size="sm"
                          align="right"
                          tone={Number(row.netProfit) >= 0 ? "positive" : "negative"}
                        />
                      </td>
                      <td className="pl-2 py-3 text-right font-semibold tabular-nums">
                        %{row.marginPercent.replace(".", ",")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2 text-xs text-[var(--text-muted)]">
                <span className="tabular-nums">
                  Sayfa {safePage} / {totalPages} ({rows.length} satır)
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
      </div>
    </div>
  );
}
