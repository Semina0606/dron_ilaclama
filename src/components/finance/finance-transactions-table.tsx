"use client";

import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Paperclip,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import {
  CHECK_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/finance-constants";
import type {
  PaginatedTransactionsDTO,
  TransactionRowDTO,
} from "@/server/services/finance-query.service";

export interface FinanceTransactionsTableProps {
  data: PaginatedTransactionsDTO;
  onPageChange: (page: number) => void;
  onReverse: (tx: TransactionRowDTO) => void;
  onReceipt: (tx: TransactionRowDTO) => void;
  onOpenNewExpense: () => void;
}

export function FinanceTransactionsTable({
  data,
  onPageChange,
  onReverse,
  onReceipt,
  onOpenNewExpense,
}: FinanceTransactionsTableProps) {
  if (data.items.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title="Seçili filtreye uygun hareket yok"
        description="Gelir, gider veya müşteri tahsilatı eklediğinizde hareketler burada listelenir."
        actionLabel="Gider Ekle"
        onAction={onOpenNewExpense}
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              <th className="px-4 py-3">Tarih</th>
              <th className="px-4 py-3">Tür / Kategori</th>
              <th className="px-4 py-3">Müşteri / Açıklama</th>
              <th className="px-4 py-3">Yöntem</th>
              <th className="px-4 py-3 text-right">Tutar</th>
              <th className="px-4 py-3 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {data.items.map((item) => {
              const isReversal = Boolean(item.reversesId);
              const isIncome = item.type === "INCOME";
              const signPrefix = isReversal ? "−" : isIncome ? "+" : "−";

              return (
                <tr
                  key={item.id}
                  className={
                    item.isReversed || isReversal
                      ? "bg-[var(--surface-2)]/40 opacity-80"
                      : "hover:bg-[var(--surface-2)]/50"
                  }
                >
                  <td className="px-4 py-3 tabular-nums whitespace-nowrap text-[var(--text)]">
                    {formatDateTR(item.date)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={
                          isIncome
                            ? "inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--primary-ink)]"
                            : "inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--danger-ink)]"
                        }
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="size-3" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="size-3" aria-hidden="true" />
                        )}
                        {isIncome ? "Gelir" : "Gider"}
                      </span>
                      {isReversal ? (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-ink)]">
                          Ters Kayıt
                        </span>
                      ) : item.isReversed ? (
                        <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                          İptal Edildi
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-[var(--text)]">
                      {item.category}
                    </p>
                  </td>
                  <td className="max-w-xs px-4 py-3">
                    {item.customerId && item.customerName ? (
                      <Link
                        href={`/dashboard/customers/${item.customerId}`}
                        className="font-semibold text-[var(--primary-ink)] hover:underline"
                      >
                        {item.customerName}
                      </Link>
                    ) : null}
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {item.description || "—"}
                    </p>
                    {item.reversalReason ? (
                      <p className="text-[11px] text-[var(--accent-ink)]">
                        Neden: {item.reversalReason}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                    <span>{PAYMENT_METHOD_LABELS[item.method]}</span>
                    {item.checkNo ? (
                      <span className="block text-[11px]">
                        #{item.checkNo}
                        {item.checkStatus
                          ? ` · ${CHECK_STATUS_LABELS[item.checkStatus]}`
                          : ""}
                      </span>
                    ) : null}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-bold tabular-nums-money ${
                      isReversal
                        ? "text-[var(--text-muted)] line-through"
                        : isIncome
                          ? "text-[var(--primary-ink)]"
                          : "text-[var(--danger-ink)]"
                    }`}
                  >
                    {signPrefix}
                    {formatMoneyTR(item.amount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      {isIncome && !isReversal ? (
                        <a
                          href={`/api/pdf/transactions/${item.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Tahsilat makbuzu PDF"
                          title="Tahsilat makbuzu (PDF)"
                          className="inline-flex size-9 items-center justify-center rounded-lg text-[var(--primary-ink)] transition-colors hover:bg-[var(--primary-soft)]"
                        >
                          <FileText className="size-4" aria-hidden="true" />
                        </a>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Fiş / belge"
                        title={
                          item.receiptFileId ? "Fişi görüntüle / değiştir" : "Fiş yükle"
                        }
                        onClick={() => onReceipt(item)}
                      >
                        <Paperclip
                          className={`size-4 ${
                            item.receiptFileId
                              ? "text-[var(--primary)]"
                              : "text-[var(--text-muted)]"
                          }`}
                          aria-hidden="true"
                        />
                      </Button>
                      {!isReversal && !item.isReversed ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Ters kayıt oluştur"
                          title="Ters kayıt oluştur"
                          onClick={() => onReverse(item)}
                        >
                          <RotateCcw
                            className="size-4 text-[var(--danger)]"
                            aria-hidden="true"
                          />
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobil Kart Gorunumu */}
      <div className="divide-y divide-[var(--border)] md:hidden">
        {data.items.map((item) => {
          const isReversal = Boolean(item.reversesId);
          const isIncome = item.type === "INCOME";
          return (
            <div key={item.id} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    {formatDateTR(item.date)} · {item.category}
                  </span>
                  <p className="text-sm font-semibold text-[var(--text)]">
                    {item.customerName ?? (item.description || item.category)}
                  </p>
                </div>
                <span
                  className={`tabular-nums-money text-sm font-bold ${
                    isIncome
                      ? "text-[var(--primary-ink)]"
                      : "text-[var(--danger-ink)]"
                  }`}
                >
                  {isReversal ? "−" : isIncome ? "+" : "−"}
                  {formatMoneyTR(item.amount)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>{PAYMENT_METHOD_LABELS[item.method]}</span>
                <div className="flex items-center gap-1">
                  {isIncome && !isReversal ? (
                    <a
                      href={`/api/pdf/transactions/${item.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-[var(--primary-ink)]"
                    >
                      <FileText className="size-3.5" aria-hidden="true" />
                      <span>PDF</span>
                    </a>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onReceipt(item)}
                  >
                    Fiş
                  </Button>
                  {!isReversal && !item.isReversed ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-[var(--danger-ink)]"
                      onClick={() => onReverse(item)}
                    >
                      Ters Kayıt
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sayfalama */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-sm">
        <span className="tabular-nums text-[var(--text-muted)]">
          Sayfa {data.page} / {data.totalPages} ({data.total} kayıt)
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={data.page <= 1}
            onClick={() => onPageChange(data.page - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            <span>Önceki</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={data.page >= data.totalPages}
            onClick={() => onPageChange(data.page + 1)}
          >
            <span>Sonraki</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
