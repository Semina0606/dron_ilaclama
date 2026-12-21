"use client";

import { useState, useTransition } from "react";
import {
  FileText,
  PlaneTakeoff,
  Send,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { QUOTE_STATUS_BADGE } from "@/components/operations/operation-status-helpers";
import { QuoteConvertDialog } from "@/components/operations/quote-convert-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import { formatPhoneTR } from "@/lib/format";
import { PRICING_MODEL_LABELS } from "@/lib/pricing";
import { updateQuoteStatusAction } from "@/server/actions/quote.actions";
import type {
  OperationCustomerOption,
  OperationOperatorOption,
} from "@/server/services/operation-query.service";
import type {
  QuoteDTO,
  QuoteListResult,
  QuoteStatusValue,
} from "@/server/services/quote-query.service";

export interface QuotesListSectionProps {
  quotesData: QuoteListResult;
  customers: OperationCustomerOption[];
  operators: OperationOperatorOption[];
  onOpenNewQuote: () => void;
  onRefresh: () => void;
}

export function QuotesListSection({
  quotesData,
  customers,
  operators,
  onOpenNewQuote,
  onRefresh,
}: QuotesListSectionProps) {
  const [convertTarget, setConvertTarget] = useState<QuoteDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleStatusChange(quote: QuoteDTO, nextStatus: QuoteStatusValue) {
    setBusyId(quote.id);
    startTransition(async () => {
      const res = await updateQuoteStatusAction({
        id: quote.id,
        status: nextStatus,
      });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Teklif durumu güncellendi.");
      onRefresh();
    });
  }

  if (quotesData.items.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Henüz fiyat teklifi yok"
        description="Müşteriler veya potansiyel müşteriler için dönüm/saat bazlı teklif oluşturun ve kabul edildiğinde tek tıkla operasyona dönüştürün."
        actionLabel="İlk Teklifi Oluştur"
        onAction={onOpenNewQuote}
      />
    );
  }

  return (
    <div className="space-y-3">
      {quotesData.items.map((quote) => {
        const effectiveStatus: QuoteStatusValue = quote.isExpiredByDate
          ? "EXPIRED"
          : quote.status;
        const badge = QUOTE_STATUS_BADGE[effectiveStatus];
        const isBusy = busyId === quote.id;
        const canConvert =
          !quote.operationId &&
          effectiveStatus !== "REJECTED" &&
          effectiveStatus !== "EXPIRED";

        return (
          <article
            key={quote.id}
            className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge variant={badge.variant} label={badge.label} />
                  <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                    {PRICING_MODEL_LABELS[quote.pricingModel]}
                  </span>
                  <span className="text-xs tabular-nums text-[var(--text-muted)]">
                    Geçerlilik: {formatDateTR(quote.validUntil)}
                  </span>
                </div>

                <h3 className="text-base font-bold text-[var(--text)]">
                  {quote.customerName}
                  {quote.fieldName ? (
                    <span className="font-normal text-[var(--text-muted)]">
                      {" "}
                      · {quote.fieldName}
                    </span>
                  ) : null}
                </h3>

                <p className="text-xs text-[var(--text-muted)]">
                  <span className="tabular-nums font-semibold text-[var(--text)]">
                    {formatDecareTR(quote.estimatedDecare)} dönüm
                  </span>{" "}
                  · <span className="tabular-nums">{quote.estimatedDurationHours} sa</span>
                  {quote.leadPhone ? ` · ${formatPhoneTR(quote.leadPhone)}` : ""}
                  {quote.operationId ? " · Operasyona dönüştürüldü" : ""}
                </p>

                {quote.notes ? (
                  <p className="text-xs text-[var(--text)]">Not: {quote.notes}</p>
                ) : null}
              </div>

              <div className="flex flex-col items-end gap-2">
                <div className="text-right">
                  <MoneyText amount={quote.totalAmount} size="lg" align="right" />
                  <p className="text-[11px] tabular-nums text-[var(--text-muted)]">
                    Ara: <MoneyText amount={quote.subtotal} size="sm" className="text-[11px]" /> · KDV:{" "}
                    <MoneyText amount={quote.vatAmount} size="sm" className="text-[11px]" />
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <a
                    href={`/api/pdf/quotes/${quote.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
                  >
                    <FileText className="size-3.5" aria-hidden="true" />
                    <span>PDF</span>
                  </a>
                  {effectiveStatus === "DRAFT" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(quote, "SENT")}
                    >
                      <Send className="size-3.5" aria-hidden="true" />
                      <span>Gönderildi</span>
                    </Button>
                  ) : null}

                  {canConvert ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => setConvertTarget(quote)}
                    >
                      <PlaneTakeoff className="size-3.5" aria-hidden="true" />
                      <span>Kabul &amp; Operasyon</span>
                    </Button>
                  ) : null}

                  {effectiveStatus === "DRAFT" || effectiveStatus === "SENT" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-[var(--danger-ink)]"
                      disabled={isBusy}
                      onClick={() => handleStatusChange(quote, "REJECTED")}
                    >
                      <XCircle className="size-3.5" aria-hidden="true" />
                      <span>Reddet</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </article>
        );
      })}

      <QuoteConvertDialog
        quote={convertTarget}
        onOpenChange={(open) => !open && setConvertTarget(null)}
        customers={customers}
        operators={operators}
        onConverted={onRefresh}
      />
    </div>
  );
}
