"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Filter } from "lucide-react";
import { SeasonSummaryCard } from "@/components/dashboard/season-summary-card";
import { AllEntriesLedgerTab } from "@/components/reports/all-entries-ledger-tab";
import { CustomersRiskTab } from "@/components/reports/customers-risk-tab";
import { OperatorReportTab } from "@/components/reports/operator-report-tab";
import { ProfitabilityTab } from "@/components/reports/profitability-tab";
import { LazyYoYComparisonChart } from "@/components/reports/yoy-comparison-chart-lazy";
import { MoneyText } from "@/components/shared/money-text";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import type { AdminReportsDashboardDTO } from "@/server/services/reports.service";
import type { ReportsFullLedgerDTO } from "@/server/services/reports-ledger.service";
import type { SeasonSummaryDTO } from "@/server/services/season-followup.service";

export function ReportsPageClient({
  report,
  seasonSummary,
  ledger,
  initialTab = "gelir-gider",
}: {
  report: AdminReportsDashboardDTO;
  seasonSummary: SeasonSummaryDTO;
  ledger: ReportsFullLedgerDTO;
  initialTab?: string;
}) {
  const router = useRouter();
  const [startDate, setStartDate] = useState(report.range.startDate);
  const [endDate, setEndDate] = useState(report.range.endDate);

  function applyRange(e: React.FormEvent) {
    e.preventDefault();
    if (!startDate || !endDate) return;
    router.push(`/dashboard/reports?startDate=${startDate}&endDate=${endDate}`);
  }

  const excelHref = `/api/reports/export-excel?startDate=${encodeURIComponent(report.range.startDate)}&endDate=${encodeURIComponent(report.range.endDate)}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Raporlar & Karar Destek"
        description="Kârlılık kırılımları, operatör performansı, yıl karşılaştırması ve müşteri risk analizi."
        actions={
          <a
            href={excelHref}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>Excel&apos;e Aktar</span>
          </a>
        }
      />

      <SeasonSummaryCard summary={seasonSummary} isAdmin />

      <form
        onSubmit={applyRange}
        className="flex flex-wrap items-end gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
      >
        <div className="space-y-1">
          <label htmlFor="rep-start" className="text-xs font-semibold">
            Başlangıç Tarihi
          </label>
          <Input
            id="rep-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="rep-end" className="text-xs font-semibold">
            Bitiş Tarihi
          </label>
          <Input
            id="rep-end"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
        <Button type="submit" variant="outline" className="min-h-11">
          <Filter className="size-4" aria-hidden="true" />
          <span>Raporu Güncelle</span>
        </Button>
      </form>

      <Tabs defaultValue={initialTab} className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 rounded-[14px] bg-[var(--surface-2)] p-1">
          <TabsTrigger value="gelir-gider">Tüm Gelir &amp; Giderler</TabsTrigger>
          <TabsTrigger value="karlilik">Kârlılık</TabsTrigger>
          <TabsTrigger value="operator">Operatörler</TabsTrigger>
          <TabsTrigger value="yoy">Yıl Karşılaştırma</TabsTrigger>
          <TabsTrigger value="musteriler">Müşteri Analizi</TabsTrigger>
        </TabsList>

        <TabsContent value="gelir-gider">
          <AllEntriesLedgerTab ledger={ledger} />
        </TabsContent>

        <TabsContent value="karlilik">
          <ProfitabilityTab report={report} />
        </TabsContent>

        <TabsContent value="operator">
          <OperatorReportTab operators={report.operators} />
        </TabsContent>

        <TabsContent value="yoy">
          <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[var(--text)]">
                  Geçen Yıl Aynı Dönem Karşılaştırması
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {formatDateTR(report.yoy.currentRange.startDate)} –{" "}
                  {formatDateTR(report.yoy.currentRange.endDate)} vs.{" "}
                  {formatDateTR(report.yoy.previousRange.startDate)} –{" "}
                  {formatDateTR(report.yoy.previousRange.endDate)}
                </p>
              </div>
              <div className="flex flex-wrap gap-3 text-xs tabular-nums">
                <span className="rounded-full bg-[var(--primary-soft)] px-3 py-1 font-semibold text-[var(--primary-ink)]">
                  Dönüm: {formatDecareTR(report.yoy.current.decare)} (Geçen yıl:{" "}
                  {formatDecareTR(report.yoy.previous.decare)})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-[12px] bg-[var(--surface-2)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Gelir</p>
                <MoneyText amount={report.yoy.current.income} size="md" />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Geçen yıl: <MoneyText amount={report.yoy.previous.income} size="sm" />
                  {report.yoy.changes.incomePercent
                    ? ` (${report.yoy.changes.incomePercent}%)`
                    : ""}
                </p>
              </div>
              <div className="rounded-[12px] bg-[var(--surface-2)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Gider</p>
                <MoneyText amount={report.yoy.current.expense} size="md" />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Geçen yıl: <MoneyText amount={report.yoy.previous.expense} size="sm" />
                  {report.yoy.changes.expensePercent
                    ? ` (${report.yoy.changes.expensePercent}%)`
                    : ""}
                </p>
              </div>
              <div className="rounded-[12px] bg-[var(--surface-2)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Net Kâr</p>
                <MoneyText amount={report.yoy.current.net} size="md" />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Geçen yıl: <MoneyText amount={report.yoy.previous.net} size="sm" />
                </p>
              </div>
            </div>

            <LazyYoYComparisonChart rows={report.yoy.chartRows} />
          </div>
        </TabsContent>

        <TabsContent value="musteriler">
          <CustomersRiskTab
            bestCustomers={report.bestCustomers}
            riskyCustomers={report.riskyCustomers}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
