"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  RECEIVABLE_STATUS_LABELS,
  type PaymentMethodValue,
} from "@/lib/finance-constants";
import {
  autoAllocateAdvanceAction,
  getCustomerOpenReceivablesAction,
  recordCustomerPaymentAction,
} from "@/server/actions/finance.actions";
import type { ReceivableRowDTO } from "@/server/services/finance-query.service";
import type { AdvanceSuggestion } from "@/server/services/finance.service";
import type { SimpleCustomerOption } from "@/components/finance/transaction-form-dialog";

export interface PaymentCollectionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate: string;
  customers: SimpleCustomerOption[];
  initialCustomerId?: string;
  onSaved: () => void;
}

export function PaymentCollectionDialog(props: PaymentCollectionDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open ? (
        <PaymentCollectionDialogInner
          key={`${props.initialCustomerId ?? ""}-${props.defaultDate}`}
          {...props}
        />
      ) : null}
    </Dialog>
  );
}

function PaymentCollectionDialogInner({
  onOpenChange,
  defaultDate,
  customers,
  initialCustomerId = "",
  onSaved,
}: PaymentCollectionDialogProps) {
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [method, setMethod] = useState<PaymentMethodValue>("BANK_TRANSFER");
  const [checkNo, setCheckNo] = useState("");
  const [checkDueDate, setCheckDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [autoAllocate, setAutoAllocate] = useState(true);
  const [manualAmounts, setManualAmounts] = useState<Record<string, string>>({});
  const [openReceivables, setOpenReceivables] = useState<ReceivableRowDTO[]>([]);
  const [advanceSuggestion, setAdvanceSuggestion] =
    useState<AdvanceSuggestion | null>(null);
  const [loadedCustomerId, setLoadedCustomerId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadingRecs = Boolean(customerId) && loadedCustomerId !== customerId;

  useEffect(() => {
    if (!customerId) return;
    let active = true;
    getCustomerOpenReceivablesAction({ customerId }).then((res) => {
      if (!active) return;
      setLoadedCustomerId(customerId);
      if (res.ok) {
        setOpenReceivables(res.data.openReceivables);
        setAdvanceSuggestion(res.data.advanceSuggestion);
      }
    });
    return () => {
      active = false;
    };
  }, [customerId]);

  function handleCustomerChange(nextId: string) {
    setCustomerId(nextId);
    setManualAmounts({});
    if (!nextId) {
      setOpenReceivables([]);
      setAdvanceSuggestion(null);
      setLoadedCustomerId(null);
    }
  }

  function handleApplyAdvance() {
    if (!customerId) return;
    startTransition(async () => {
      const res = await autoAllocateAdvanceAction({ customerId });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        `${formatMoneyTR(res.data.allocatedTotal)} tutarında mevcut avans alacaklara mahsup edildi.`,
      );
      const refreshed = await getCustomerOpenReceivablesAction({ customerId });
      if (refreshed.ok) {
        setOpenReceivables(refreshed.data.openReceivables);
        setAdvanceSuggestion(refreshed.data.advanceSuggestion);
      }
      onSaved();
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const allocations = autoAllocate
      ? undefined
      : Object.entries(manualAmounts)
          .filter(([, v]) => v.trim() !== "" && Number(v.replace(",", ".")) > 0)
          .map(([receivableId, val]) => ({ receivableId, amount: val.trim() }));

    startTransition(async () => {
      const res = await recordCustomerPaymentAction({
        customerId,
        amount,
        date,
        method,
        description,
        autoAllocate,
        allocations,
        ...(method === "CHECK"
          ? { checkNo: checkNo.trim(), checkDueDate: checkDueDate || null }
          : {}),
      });

      if (!res.ok) {
        setFormError(res.error.message);
        return;
      }

      const advMsg =
        res.data.advanceAmount !== "0.00"
          ? ` (${formatMoneyTR(res.data.advanceAmount)} avans olarak işlendi)`
          : "";
      toast.success(`Tahsilat kaydedildi${advMsg}.`);
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Müşteri Tahsilatı Kaydet</DialogTitle>
          <DialogDescription>
            Tahsilat tutarını açık alacaklara otomatik (en eskiden yeniye) veya
            elle dağıtın. Fazla tutar müşteri avansı olarak saklanır.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger-ink)]"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Müşteri
              </label>
              <select
                value={customerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                required
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="">Müşteri seçin...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Tahsilat Tutarı (₺)
              </label>
              <Input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Örn. 10000.00"
                inputMode="decimal"
                required
              />
            </div>
          </div>

          {advanceSuggestion && advanceSuggestion.applicableAmount !== "0.00" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--info)]/30 bg-[var(--info-soft)] p-3 text-xs text-[var(--info-ink)]">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 shrink-0" aria-hidden="true" />
                <span>
                  Müşterinin{" "}
                  <strong className="tabular-nums">
                    {formatMoneyTR(advanceSuggestion.availableAdvance)}
                  </strong>{" "}
                  kullanılabilir avansı var.{" "}
                  <strong className="tabular-nums">
                    {formatMoneyTR(advanceSuggestion.applicableAmount)}
                  </strong>{" "}
                  açık alacaklara mahsup edilebilir.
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

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Tarih
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Ödeme Yöntemi
              </label>
              <select
                value={method}
                onChange={(e) =>
                  setMethod(e.target.value as PaymentMethodValue)
                }
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_METHOD_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {method === "CHECK" ? (
            <div className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Çek Numarası
                </label>
                <Input
                  value={checkNo}
                  onChange={(e) => setCheckNo(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Çek Vade Tarihi
                </label>
                <Input
                  type="date"
                  value={checkDueDate}
                  onChange={(e) => setCheckDueDate(e.target.value)}
                  required
                />
              </div>
            </div>
          ) : null}

          <div className="rounded-xl border border-[var(--border)] p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--text)]">
                Açık Alacaklar ({openReceivables.length})
              </span>
              <div className="flex items-center gap-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    checked={autoAllocate}
                    onChange={() => setAutoAllocate(true)}
                  />
                  <span>Otomatik (en eskiden)</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    checked={!autoAllocate}
                    onChange={() => setAutoAllocate(false)}
                  />
                  <span>Elle dağıt</span>
                </label>
              </div>
            </div>

            {loadingRecs ? (
              <p className="py-3 text-center text-xs text-[var(--text-muted)]">
                Açık alacaklar yükleniyor...
              </p>
            ) : openReceivables.length === 0 ? (
              <p className="py-2 text-xs text-[var(--text-muted)]">
                {customerId
                  ? "Açık alacak bulunmuyor — tahsilat müşteri avansı olarak kaydedilecek."
                  : "Açık alacakları görmek için müşteri seçin."}
              </p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {openReceivables.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface-2)]/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--text)]">
                        {rec.fieldName} · {formatDateTR(rec.operationDate)}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        Vade: {rec.dueDate ? formatDateTR(rec.dueDate) : "Hasatta"} ·{" "}
                        {RECEIVABLE_STATUS_LABELS[rec.status]}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums-money font-bold text-[var(--text)]">
                        Kalan: {formatMoneyTR(rec.remainingAmount)}
                      </span>
                      {!autoAllocate ? (
                        <Input
                          className="h-9 w-28 text-right text-xs"
                          placeholder="0.00"
                          inputMode="decimal"
                          value={manualAmounts[rec.id] ?? ""}
                          onChange={(e) =>
                            setManualAmounts((prev) => ({
                              ...prev,
                              [rec.id]: e.target.value,
                            }))
                          }
                        />
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Açıklama
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="İsteğe bağlı tahsilat notu..."
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending || !customerId}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Tahsilatı Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
