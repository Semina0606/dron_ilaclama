"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  FileSpreadsheet,
  HandCoins,
  Loader2,
  Percent,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { FinanceChartsLazy } from "@/components/finance/finance-charts-lazy";
import { FinanceTransactionsTable } from "@/components/finance/finance-transactions-table";
import { PaymentCollectionDialog } from "@/components/finance/payment-collection-dialog";
import { PeriodLocksPanel } from "@/components/finance/period-locks-panel";
import { ReceiptDialog } from "@/components/finance/receipt-dialog";
import { RecurringExpensesPanel } from "@/components/finance/recurring-expenses-panel";
import { ReverseTransactionDialog } from "@/components/finance/reverse-transaction-dialog";
import {
  TransactionFormDialog,
  type SimpleCustomerOption,
} from "@/components/finance/transaction-form-dialog";
import { KpiCard } from "@/components/shared/kpi-card";
import { PageHeader } from "@/components/shared/page-header";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from "@/lib/finance-constants";
import type {
  CategoryBreakdownItem,
  FinanceSummaryDTO,
  MonthlyCashflowPoint,
  PaginatedTransactionsDTO,
  TransactionRowDTO,
} from "@/server/services/finance-query.service";
import type {
  DraftExpenseDTO,
  RecurringExpenseDTO,
} from "@/server/services/finance-reports.service";
import type { PeriodLockDTO } from "@/server/services/period-lock.service";

type FinanceTab = "ledger" | "recurring" | "locks";

const TAB_OPTIONS = [
  { value: "ledger", label: "Gelir & Gider" },
  { value: "recurring", label: "Tekrarlayan Giderler" },
  { value: "locks", label: "Dönem Kilidi" },
] as const;

const PERIOD_PRESETS = [
  { value: "this-month", label: "Bu Ay" },
  { value: "last-month", label: "Geçen Ay" },
  { value: "this-year", label: "Bu Yıl" },
  { value: "custom", label: "Özel" },
] as const;

export interface FinancePageClientProps {
  todayStr: string;
  preset: string;
  startDate: string;
  endDate: string;
  typeFilter: "ALL" | "INCOME" | "EXPENSE";
  categoryFilter: string;
  customerFilter: string;
  initialModal?: "income" | "expense" | "payment" | null;
  summary: FinanceSummaryDTO;
  transactions: PaginatedTransactionsDTO;
  monthlySeries: MonthlyCashflowPoint[];
  expenseBreakdown: CategoryBreakdownItem[];
  customers: SimpleCustomerOption[];
  recurringRules: RecurringExpenseDTO[];
  draftExpenses: DraftExpenseDTO[];
  periodLocks: PeriodLockDTO[];
}

export function FinancePageClient(props: FinancePageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<FinanceTab>("ledger");
  const [txDialogMode, setTxDialogMode] = useState<"INCOME" | "EXPENSE" | null>(
    props.initialModal === "income"
      ? "INCOME"
      : props.initialModal === "expense"
        ? "EXPENSE"
        : null,
  );
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(
    props.initialModal === "payment",
  );
  const [reversingTx, setReversingTx] = useState<TransactionRowDTO | null>(null);
  const [receiptTx, setReceiptTx] = useState<TransactionRowDTO | null>(null);
  const [customStart, setCustomStart] = useState(props.startDate);
  const [customEnd, setCustomEnd] = useState(props.endDate);
  const [exporting, setExporting] = useState(false);

  const allCategories = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

  function pushParams(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("new");
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    router.push(`/dashboard/finance?${params.toString()}`);
  }

  async function handleExportExcel() {
    setExporting(true);
    try {
      const response = await fetch("/api/finance/export-excel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: props.startDate,
          endDate: props.endDate,
          type: props.typeFilter,
          category: props.categoryFilter || undefined,
          customerId: props.customerFilter || undefined,
        }),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        toast.error(
          errBody?.error ?? "Excel raporu oluşturulurken bir hata oluştu.",
        );
        return;
      }

      const blob = await response.blob();
      const cd = response.headers.get("Content-Disposition") ?? "";
      const match = /filename="([^"]+)"/.exec(cd);
      const filename = match?.[1] ?? `DROTAR_Rapor_${props.todayStr}.xlsx`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Excel dosyan indirildi.");
    } catch {
      toast.error("Excel indirilirken bağlantı hatası oluştu.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gelir & Gider"
        description="Tahsilatlar, giderler, kârlılık özeti, tekrarlayan giderler ve dönem kilidi."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              disabled={exporting}
              onClick={handleExportExcel}
            >
              {exporting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="size-4" aria-hidden="true" />
              )}
              <span>Excel İndir</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPaymentDialogOpen(true)}
            >
              <HandCoins className="size-4" aria-hidden="true" />
              <span>Tahsilat Al</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setTxDialogMode("EXPENSE")}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Gider</span>
            </Button>
            <Button type="button" onClick={() => setTxDialogMode("INCOME")}>
              <Plus className="size-4" aria-hidden="true" />
              <span>Gelir</span>
            </Button>
          </>
        }
      />

      <SegmentedControl
        ariaLabel="Finans modülü sekmeleri"
        options={TAB_OPTIONS}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === "ledger" ? (
        <div className="space-y-5">
          {/* Filtre Cubugu */}
          <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
            <div className="flex flex-wrap items-center gap-2">
              {PERIOD_PRESETS.map((p) => (
                <Button
                  key={p.value}
                  type="button"
                  size="sm"
                  variant={props.preset === p.value ? "default" : "outline"}
                  onClick={() =>
                    pushParams({
                      preset: p.value,
                      start: p.value === "custom" ? customStart : null,
                      end: p.value === "custom" ? customEnd : null,
                      page: null,
                    })
                  }
                >
                  {p.label}
                </Button>
              ))}
              {props.preset === "custom" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="h-9 w-40"
                    aria-label="Başlangıç tarihi"
                  />
                  <Input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="h-9 w-40"
                    aria-label="Bitiş tarihi"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      pushParams({
                        preset: "custom",
                        start: customStart,
                        end: customEnd,
                        page: null,
                      })
                    }
                  >
                    Uygula
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <select
                aria-label="İşlem türü"
                value={props.typeFilter}
                onChange={(e) =>
                  pushParams({
                    type: e.target.value === "ALL" ? null : e.target.value,
                    page: null,
                  })
                }
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="ALL">Tüm Türler</option>
                <option value="INCOME">Yalnızca Gelir</option>
                <option value="EXPENSE">Yalnızca Gider</option>
              </select>

              <select
                aria-label="Kategori filtresi"
                value={props.categoryFilter}
                onChange={(e) =>
                  pushParams({ category: e.target.value || null, page: null })
                }
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="">Tüm Kategoriler</option>
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Müşteri filtresi"
                value={props.customerFilter}
                onChange={(e) =>
                  pushParams({ customerId: e.target.value || null, page: null })
                }
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="">Tüm Müşteriler</option>
                {props.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Ozet KPI Kartlari */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Dönem Geliri"
              amount={props.summary.income}
              icon={TrendingUp}
              tone="primary"
              sparkline={props.monthlySeries.map((p) => p.income)}
            />
            <KpiCard
              label="Dönem Gideri"
              amount={props.summary.expense}
              icon={TrendingDown}
              tone="danger"
              sparkline={props.monthlySeries.map((p) => p.expense)}
            />
            <KpiCard
              label="Net Kâr"
              amount={props.summary.net}
              icon={Wallet}
              tone="info"
              sparkline={props.monthlySeries.map((p) => p.net)}
            />
            <KpiCard
              label="Kâr Marjı"
              valueText={`%${props.summary.marginPercent.replace(".", ",")}`}
              icon={Percent}
              tone="accent"
            />
          </div>

          {/* Lazy Recharts Grafikleri */}
          <FinanceChartsLazy
            monthlySeries={props.monthlySeries}
            expenseBreakdown={props.expenseBreakdown}
          />

          {/* Hareketler Tablosu */}
          <FinanceTransactionsTable
            data={props.transactions}
            onPageChange={(page) => pushParams({ page: String(page) })}
            onReverse={setReversingTx}
            onReceipt={setReceiptTx}
            onOpenNewExpense={() => setTxDialogMode("EXPENSE")}
          />
        </div>
      ) : activeTab === "recurring" ? (
        <RecurringExpensesPanel
          todayStr={props.todayStr}
          rules={props.recurringRules}
          drafts={props.draftExpenses}
          onChanged={() => router.refresh()}
        />
      ) : (
        <PeriodLocksPanel
          defaultMonth={props.todayStr.slice(0, 7)}
          locks={props.periodLocks}
          onChanged={() => router.refresh()}
        />
      )}

      <TransactionFormDialog
        open={txDialogMode !== null}
        onOpenChange={(open) => !open && setTxDialogMode(null)}
        mode={txDialogMode ?? "INCOME"}
        defaultDate={props.todayStr}
        customers={props.customers}
        onSaved={() => router.refresh()}
      />

      <PaymentCollectionDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        defaultDate={props.todayStr}
        customers={props.customers}
        onSaved={() => router.refresh()}
      />

      <ReverseTransactionDialog
        transaction={reversingTx}
        onOpenChange={(open) => !open && setReversingTx(null)}
        onReversed={() => router.refresh()}
      />

      <ReceiptDialog
        transaction={receiptTx}
        onOpenChange={(open) => !open && setReceiptTx(null)}
        onUploaded={() => router.refresh()}
      />
    </div>
  );
}
