"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2, PlaneTakeoff } from "lucide-react";
import { toast } from "sonner";
import {
  CHEMICAL_SUPPLIER_LABELS,
  DUE_TYPE_LABELS,
} from "@/components/operations/operation-status-helpers";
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
import {
  getIstanbulTodayString,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import { convertQuoteToOperationAction } from "@/server/actions/quote.actions";
import type {
  OperationCustomerOption,
  OperationOperatorOption,
} from "@/server/services/operation-query.service";
import type {
  ChemicalSupplierValue,
  PaymentDueTypeValue,
} from "@/server/services/operation-types";
import type { QuoteDTO } from "@/server/services/quote-query.service";

const SELECT_CLASS =
  "flex min-h-11 w-full rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]";

export interface QuoteConvertDialogProps {
  quote: QuoteDTO | null;
  onOpenChange: (open: boolean) => void;
  customers: OperationCustomerOption[];
  operators: OperationOperatorOption[];
  onConverted: () => void;
}

export function QuoteConvertDialog(props: QuoteConvertDialogProps) {
  if (!props.quote) return null;
  return <QuoteConvertDialogInner {...props} quote={props.quote} />;
}

function QuoteConvertDialogInner({
  quote,
  onOpenChange,
  customers,
  operators,
  onConverted,
}: Omit<QuoteConvertDialogProps, "quote"> & { quote: QuoteDTO }) {
  const [customerId, setCustomerId] = useState(quote.customerId ?? "");
  const [fieldId, setFieldId] = useState(quote.fieldId ?? "");
  const [operatorId, setOperatorId] = useState(operators[0]?.id ?? "");
  const [operationDate, setOperationDate] = useState(() =>
    getIstanbulTodayString(),
  );
  const [createAppointment, setCreateAppointment] = useState(true);
  const [timeSlot, setTimeSlot] = useState<AppointmentTimeSlotKey>("MORNING");
  const [dueType, setDueType] = useState<PaymentDueTypeValue>("ON_DELIVERY");
  const [paymentDueDate, setPaymentDueDate] = useState("");
  const [chemicalSuppliedBy, setChemicalSuppliedBy] =
    useState<ChemicalSupplierValue>("BUSINESS");
  const [notes, setNotes] = useState(quote.notes);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    startTransition(async () => {
      const res = await convertQuoteToOperationAction({
        quoteId: quote.id,
        customerId,
        fieldId,
        operatorId,
        operationDate,
        createAppointment,
        timeSlot,
        dueType,
        paymentDueDate: dueType === "FIXED" ? paymentDueDate : null,
        chemicalSuppliedBy,
        notes,
      });

      if (!res.ok) {
        setFormError(res.error.message);
        toast.error(res.error.message);
        return;
      }

      toast.success(
        createAppointment
          ? "Teklif kabul edildi; randevu ve operasyon aynı fiyatla oluşturuldu."
          : "Teklif kabul edildi ve operasyon aynı fiyatla oluşturuldu.",
      );
      onOpenChange(false);
      onConverted();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Teklifi Operasyona Dönüştür</DialogTitle>
          <DialogDescription>
            Teklifteki birim fiyat snapshot&apos;ı birebir korunur. Genel tarife
            değişmiş olsa bile tutar değişmez.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between rounded-[var(--radius-input)] bg-[var(--primary-soft)] px-4 py-3">
          <div>
            <p className="text-xs font-semibold text-[var(--primary-ink)]">
              Sabit Teklif Tutarı
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {quote.customerName} · {quote.estimatedDecare} dönüm
            </p>
          </div>
          <MoneyText amount={quote.totalAmount} size="lg" tone="positive" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {formError ? (
            <div
              role="alert"
              className="rounded-[var(--radius-input)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="conv-cust" className="text-xs font-semibold">
                Müşteri *
              </label>
              <select
                id="conv-cust"
                value={customerId}
                onChange={(e) => {
                  setCustomerId(e.target.value);
                  setFieldId("");
                }}
                className={SELECT_CLASS}
              >
                <option value="">Müşteri seçin...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="conv-field" className="text-xs font-semibold">
                Tarla *
              </label>
              <select
                id="conv-field"
                value={fieldId}
                onChange={(e) => setFieldId(e.target.value)}
                disabled={!selectedCustomer}
                className={SELECT_CLASS}
              >
                <option value="">Tarla seçin...</option>
                {selectedCustomer?.fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.areaDecare} dönüm)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="conv-op" className="text-xs font-semibold">
                Operatör *
              </label>
              <select
                id="conv-op"
                value={operatorId}
                onChange={(e) => setOperatorId(e.target.value)}
                className={SELECT_CLASS}
              >
                {operators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="conv-date" className="text-xs font-semibold">
                Operasyon Tarihi *
              </label>
              <Input
                id="conv-date"
                type="date"
                value={operationDate}
                onChange={(e) => setOperationDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface-2)] p-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
              <input
                type="checkbox"
                checked={createAppointment}
                onChange={(e) => setCreateAppointment(e.target.checked)}
                className="size-4 accent-[var(--primary)]"
              />
              Onaylı randevu kaydı da oluştur
            </label>
            {createAppointment ? (
              <select
                aria-label="Zaman dilimi"
                value={timeSlot}
                onChange={(e) =>
                  setTimeSlot(e.target.value as AppointmentTimeSlotKey)
                }
                className={SELECT_CLASS}
              >
                {Object.entries(TIME_SLOT_CONFIG).map(([k, cfg]) => (
                  <option key={k} value={k}>
                    {cfg.label} ({cfg.rangeLabel})
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="conv-due" className="text-xs font-semibold">
                Ödeme Vadesi
              </label>
              <select
                id="conv-due"
                value={dueType}
                onChange={(e) => setDueType(e.target.value as PaymentDueTypeValue)}
                className={SELECT_CLASS}
              >
                {Object.entries(DUE_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="conv-chem" className="text-xs font-semibold">
                İlaç Tedariki
              </label>
              <select
                id="conv-chem"
                value={chemicalSuppliedBy}
                onChange={(e) =>
                  setChemicalSuppliedBy(e.target.value as ChemicalSupplierValue)
                }
                className={SELECT_CLASS}
              >
                {Object.entries(CHEMICAL_SUPPLIER_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {dueType === "FIXED" ? (
            <div className="space-y-1">
              <label htmlFor="conv-due-date" className="text-xs font-semibold">
                Sabit Vade Tarihi *
              </label>
              <Input
                id="conv-due-date"
                type="date"
                value={paymentDueDate}
                onChange={(e) => setPaymentDueDate(e.target.value)}
              />
            </div>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="conv-notes" className="text-xs font-semibold">
              Notlar
            </label>
            <Textarea
              id="conv-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
              ) : (
                <PlaneTakeoff className="size-4" aria-hidden="true" />
              )}
              <span>Operasyona Dönüştür</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
