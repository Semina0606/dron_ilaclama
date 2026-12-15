"use client";

import { useState, useTransition } from "react";
import {
  FileSpreadsheet,
  FileText,
  HandCoins,
  Loader2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { PaymentCollectionDialog } from "@/components/finance/payment-collection-dialog";
import { Button } from "@/components/ui/button";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import { PAYMENT_METHOD_LABELS } from "@/lib/finance-constants";
import { autoAllocateAdvanceAction } from "@/server/actions/finance.actions";
import type { CustomerStatementDTO } from "@/server/services/finance-reports.service";

export interface CustomerStatementSectionProps {
  statement: CustomerStatementDTO;
  todayStr: string;
  onChanged: () => void;
}

export function CustomerStatementSection({
  statement,
  todayStr,
  onChanged,
}: CustomerStatementSectionProps) {
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [isPending, startTransition] = useTransition();

  async function handleExportStatement() {
    setExporting(true);
    try {
      const res = await fetch("/api/finance/export-statement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: statement.customerId }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        toast.error(err?.error ?? "Ekstre dışa aktarılamadı.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DROTAR_Ekstre_${todayStr}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Excel dosyan indirildi.");
    } catch {
      toast.error("Ekstre indirilirken bağlantı hatası oluştu.");
    } finally {
      setExporting(false);
    }
  }

  function handleApplyAdvance() {
    startTransition(async () => {
      const res = await autoAllocateAdvanceAction({
        customerId: statement.customerId,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        `${formatMoneyTR(res.data.allocatedTotal)} avans açık alacaklara mahsup edildi.`,
      );
      onChanged();
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">Toplam Alacak (Borç)</p>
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
            {statement.isAdvance ? "Müşteri Avansı" : "Güncel Bakiye"}
          </p>
          <p
            className={`mt-1 text-lg font-bold tabular-nums-money ${
              statement.isAdvance
                ? "text-[var(--info-ink)]"
                : statement.balance !== "0.00"
                  ? "text-[var(--accent-ink)]"
                  : "text-[var(--text)]"
            }`}
          >
            {statement.isAdvance
              ? `${formatMoneyTR(statement.balance.replace(/^-/, ""))} (Avans)`
              : formatMoneyTR(statement.balance)}
          </p>
        </div>
      </div>

      {statement.advanceSuggestion.applicableAmount !== "0.00" ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--info)]/30 bg-[var(--info-soft)] p-3 text-xs text-[var(--info-ink)]">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            <span>
              Bu müşterinin{" "}
              <strong className="tabular-nums">
                {formatMoneyTR(statement.advanceSuggestion.availableAdvance)}
              </strong>{" "}
              avansı açık alacaklara mahsup edilebilir (
              {formatMoneyTR(statement.advanceSuggestion.applicableAmount)}).
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={handleApplyAdvance}
          >
            Avansı Mahsup Et
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <a
          href={`/api/pdf/customers/${statement.customerId}/statement`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
        >
          <FileText className="size-4" aria-hidden="true" />
          <span>PDF Ekstre</span>
        </a>
        <Button
          type="button"
          variant="outline"
          disabled={exporting}
          onClick={handleExportStatement}
        >
          {exporting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <FileSpreadsheet className="size-4" aria-hidden="true" />
          )}
          <span>Excel&apos;e Aktar</span>
        </Button>
        <Button type="button" onClick={() => setPaymentOpen(true)}>
          <HandCoins className="size-4" aria-hidden="true" />
          <span>Tahsilat Al</span>
        </Button>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
        {statement.lines.length === 0 ? (
          <p className="p-6 text-center text-sm text-[var(--text-muted)]">
            Bu müşteri için henüz cari hesap hareketi oluşmadı.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3">Tarih</th>
                  <th className="px-4 py-3">Hareket</th>
                  <th className="px-4 py-3">Açıklama</th>
                  <th className="px-4 py-3 text-right">Borç</th>
                  <th className="px-4 py-3 text-right">Alacak</th>
                  <th className="px-4 py-3 text-right">Bakiye</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {statement.lines.map((line) => (
                  <tr key={line.id} className="hover:bg-[var(--surface-2)]/50">
                    <td className="px-4 py-3 text-xs tabular-nums whitespace-nowrap">
                      {formatDateTR(line.date)}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {line.kind === "RECEIVABLE"
                        ? "Alacak"
                        : line.kind === "REVERSAL"
                          ? "Ters Kayıt"
                          : `Ödeme (${line.method ? PAYMENT_METHOD_LABELS[line.method] : "—"})`}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                      {line.description}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money text-[var(--accent-ink)]">
                      {line.debit !== "0.00" ? formatMoneyTR(line.debit) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money text-[var(--primary-ink)]">
                      {line.credit !== "0.00" ? formatMoneyTR(line.credit) : "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums-money">
                      {formatMoneyTR(line.runningBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PaymentCollectionDialog
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        defaultDate={todayStr}
        customers={[
          { id: statement.customerId, fullName: statement.customerName },
        ]}
        initialCustomerId={statement.customerId}
        onSaved={onChanged}
      />
    </div>
  );
}
