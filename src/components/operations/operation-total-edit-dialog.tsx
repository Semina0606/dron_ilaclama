"use client";

import { useMemo, useState, useTransition, type FormEvent } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MoneyText } from "@/components/shared/money-text";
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
import { splitTotalByVat } from "@/lib/pricing";
import { updateOperationTotalAction } from "@/server/actions/operation.actions";
import type { OperationDTO } from "@/server/services/operation-types";

export interface OperationTotalEditDialogProps {
  operation: OperationDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function OperationTotalEditDialog(props: OperationTotalEditDialogProps) {
  if (!props.operation || !props.operation.pricing) return null;
  return (
    <OperationTotalEditDialogInner
      key={props.operation.id}
      operation={props.operation}
      onOpenChange={props.onOpenChange}
      onSaved={props.onSaved}
    />
  );
}

function OperationTotalEditDialogInner({
  operation,
  onOpenChange,
  onSaved,
}: {
  operation: OperationDTO;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const pricing = operation.pricing!;
  const [totalAmount, setTotalAmount] = useState(pricing.totalAmount);
  const [reason, setReason] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const splitPreview = useMemo(() => {
    const cleaned = totalAmount.trim().replace(/[.,]$/, "");
    if (!cleaned) return null;
    try {
      return splitTotalByVat(cleaned, pricing.vatRateSnapshot);
    } catch {
      return null;
    }
  }, [totalAmount, pricing.vatRateSnapshot]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setFieldError(null);

    startTransition(async () => {
      const res = await updateOperationTotalAction({
        id: operation.id,
        totalAmount,
        reason,
      });

      if (!res.ok) {
        setErrorMessage(res.error.message);
        setFieldError(res.error.fieldErrors?.totalAmount?.[0] ?? null);
        toast.error(res.error.message);
        return;
      }

      toast.success("Operasyon genel toplamı güncellendi.");
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog
      open={Boolean(operation)}
      onOpenChange={(next) => !isPending && onOpenChange(next)}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Genel Toplamı Düzenle</DialogTitle>
          <DialogDescription>
            {operation.customerName} · {operation.fieldName} (
            {formatDateTR(operation.operationDate)})
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMessage ? (
            <div
              role="alert"
              className="rounded-[var(--radius-input)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-ink)]"
            >
              {errorMessage}
            </div>
          ) : null}

          {operation.status === "COMPLETED" ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-[var(--radius-input)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-ink)]"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Bu operasyon tamamlanmış durumda. Yeni genel toplam müşterinin
                alacak bakiyesine de otomatik yansıtılır.
              </span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="edit-op-total" className="text-xs font-semibold">
              Yeni Genel Toplam (₺) *
            </label>
            <div className="relative">
              <Input
                id="edit-op-total"
                inputMode="decimal"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                aria-invalid={Boolean(fieldError)}
                className="pr-9 text-right text-base font-bold tabular-nums"
                autoFocus
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-bold text-[var(--text-muted)]"
              >
                ₺
              </span>
            </div>
            {fieldError ? (
              <p className="text-xs text-[var(--danger-ink)]">{fieldError}</p>
            ) : null}
          </div>

          {splitPreview ? (
            <div className="space-y-1.5 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>Önceki Genel Toplam</span>
                <MoneyText amount={pricing.totalAmount} size="sm" className="text-xs" />
              </div>
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>Yeni Ara Toplam (KDV Hariç)</span>
                <MoneyText amount={splitPreview.subtotal} size="sm" className="text-xs" />
              </div>
              <div className="flex items-center justify-between text-[var(--text-muted)]">
                <span>KDV (%{pricing.vatRateSnapshot})</span>
                <MoneyText amount={splitPreview.vatAmount} size="sm" className="text-xs" />
              </div>
              <div className="flex items-center justify-between border-t border-[var(--border)] pt-1.5 text-sm font-bold text-[var(--text)]">
                <span>Yeni Genel Toplam</span>
                <MoneyText amount={splitPreview.totalAmount} size="md" tone="positive" />
              </div>
            </div>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="edit-op-total-reason" className="text-xs font-semibold">
              Değişiklik Notu{" "}
              <span className="font-normal text-[var(--text-muted)]">(isteğe bağlı)</span>
            </label>
            <Textarea
              id="edit-op-total-reason"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Örn: Müşteri ile anlaşılan net tutar"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Toplamı Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
