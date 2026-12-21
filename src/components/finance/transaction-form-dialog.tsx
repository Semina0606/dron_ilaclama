"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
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
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  type PaymentMethodValue,
} from "@/lib/finance-constants";
import {
  addExpenseAction,
  addIncomeAction,
} from "@/server/actions/finance.actions";

export interface SimpleCustomerOption {
  id: string;
  fullName: string;
}

export interface TransactionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "INCOME" | "EXPENSE";
  defaultDate: string;
  customers: SimpleCustomerOption[];
  onSaved: () => void;
}

export function TransactionFormDialog(props: TransactionFormDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      {props.open ? (
        <TransactionFormDialogInner
          key={`${props.mode}-${props.defaultDate}`}
          {...props}
        />
      ) : null}
    </Dialog>
  );
}

function TransactionFormDialogInner({
  onOpenChange,
  mode,
  defaultDate,
  customers,
  onSaved,
}: TransactionFormDialogProps) {
  const categories = mode === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const [category, setCategory] = useState<string>(categories[0]);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [method, setMethod] = useState<PaymentMethodValue>("CASH");
  const [customerId, setCustomerId] = useState("");
  const [checkNo, setCheckNo] = useState("");
  const [checkDueDate, setCheckDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);

    startTransition(async () => {
      const payload = {
        category,
        amount,
        date,
        method,
        description,
        ...(mode === "INCOME" ? { customerId: customerId || null } : {}),
        ...(method === "CHECK"
          ? { checkNo: checkNo.trim(), checkDueDate: checkDueDate || null }
          : {}),
      };

      const res =
        mode === "INCOME"
          ? await addIncomeAction(payload)
          : await addExpenseAction(payload);

      if (!res.ok) {
        setFieldErrors(res.error.fieldErrors ?? {});
        setFormError(res.error.message);
        return;
      }

      toast.success(
        mode === "INCOME" ? "Gelir kaydı oluşturuldu." : "Gider kaydı oluşturuldu.",
      );
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "INCOME" ? "Yeni Gelir Kaydı" : "Yeni Gider Kaydı"}
          </DialogTitle>
          <DialogDescription>
            {mode === "INCOME"
              ? "Doğrudan gelir veya kapora/avans kaydı ekleyin."
              : "Yakıt, ilaç, bakım, personel veya diğer işletme giderini kaydedin."}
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
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-invalid={Boolean(fieldErrors.category)}
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category?.[0] ? (
                <p className="mt-1 text-xs text-[var(--danger-ink)]">
                  {fieldErrors.category[0]}
                </p>
              ) : null}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Tutar (₺)
              </label>
              <Input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Örn. 2500.00"
                inputMode="decimal"
                aria-invalid={Boolean(fieldErrors.amount)}
                required
              />
              {fieldErrors.amount?.[0] ? (
                <p className="mt-1 text-xs text-[var(--danger-ink)]">
                  {fieldErrors.amount[0]}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Tarih
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                aria-invalid={Boolean(fieldErrors.date)}
                required
              />
              {fieldErrors.date?.[0] ? (
                <p className="mt-1 text-xs text-[var(--danger-ink)]">
                  {fieldErrors.date[0]}
                </p>
              ) : null}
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

          {mode === "INCOME" ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                Müşteri (İsteğe bağlı)
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="">Müşteri bağı yok</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {method === "CHECK" ? (
            <div className="grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Çek Numarası
                </label>
                <Input
                  value={checkNo}
                  onChange={(e) => setCheckNo(e.target.value)}
                  placeholder="Örn. CHK-1024"
                  aria-invalid={Boolean(fieldErrors.checkNo)}
                  required
                />
                {fieldErrors.checkNo?.[0] ? (
                  <p className="mt-1 text-xs text-[var(--danger-ink)]">
                    {fieldErrors.checkNo[0]}
                  </p>
                ) : null}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
                  Çek Vade Tarihi
                </label>
                <Input
                  type="date"
                  value={checkDueDate}
                  onChange={(e) => setCheckDueDate(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.checkDueDate)}
                  required
                />
                {fieldErrors.checkDueDate?.[0] ? (
                  <p className="mt-1 text-xs text-[var(--danger-ink)]">
                    {fieldErrors.checkDueDate[0]}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Açıklama
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="İsteğe bağlı açıklama..."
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
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
