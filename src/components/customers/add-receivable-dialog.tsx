"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getIstanbulTodayString } from "@/lib/date";
import { createManualReceivableAction } from "@/server/actions/manual-receivable.actions";

const DESCRIPTION_PRESETS = [
  "İlaç Bedeli",
  "Devir Bakiyesi",
  "Nakliye / Ek Hizmet",
  "Dron İlaçlama Ücreti",
] as const;

interface AddReceivableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  customerName: string;
  onCreated: () => void;
}

export function AddReceivableDialog({
  open,
  onOpenChange,
  customerId,
  customerName,
  onCreated,
}: AddReceivableDialogProps) {
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [dueType, setDueType] = useState<"ON_DELIVERY" | "FIXED" | "AT_HARVEST">(
    "ON_DELIVERY",
  );
  const [dueDate, setDueDate] = useState(getIstanbulTodayString());
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isPending) return;
    setFormError(null);

    startTransition(async () => {
      const res = await createManualReceivableAction({
        customerId,
        amount,
        description,
        dueType,
        dueDate: dueType === "FIXED" ? dueDate : "",
      });

      if (!res.ok) {
        setFormError(res.error.message);
        toast.error(res.error.message);
        return;
      }

      setAmount("");
      setDescription("");
      setDueType("ON_DELIVERY");
      toast.success("Alacak kaydı eklendi ve bakiyeye yansıtıldı.");
      onOpenChange(false);
      onCreated();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle>Manuel Alacak Ekle</DialogTitle>
          <DialogDescription>
            <strong>{customerName}</strong> hesabına alacak (borç) kaydı eklenir ve
            Ödeme Takibi, ekstre ile müşteri portalına anında yansır.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {formError ? (
            <p
              role="alert"
              className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]"
            >
              {formError}
            </p>
          ) : null}

          <div className="space-y-1">
            <label htmlFor="ar-amount" className="block text-xs font-semibold">
              Alacak Tutarı (₺) *
            </label>
            <Input
              id="ar-amount"
              inputMode="decimal"
              placeholder="Örn. 2500,00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isPending}
              required
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ar-desc" className="block text-xs font-semibold">
              Açıklama *
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DESCRIPTION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDescription(preset)}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-medium text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                >
                  {preset}
                </button>
              ))}
            </div>
            <Input
              id="ar-desc"
              placeholder="Örn. Sezon başı devir bakiyesi"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isPending}
              required
              className="h-11 rounded-xl"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="ar-duetype" className="block text-xs font-semibold">
                Vade Türü
              </label>
              <select
                id="ar-duetype"
                value={dueType}
                onChange={(e) =>
                  setDueType(e.target.value as "ON_DELIVERY" | "FIXED" | "AT_HARVEST")
                }
                disabled={isPending}
                className="min-h-11 w-full rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="ON_DELIVERY">İş / Hizmet Tesliminde</option>
                <option value="FIXED">Sabit Vade Tarihi</option>
                <option value="AT_HARVEST">Hasatta</option>
              </select>
            </div>

            {dueType === "FIXED" ? (
              <div className="space-y-1">
                <label htmlFor="ar-duedate" className="block text-xs font-semibold">
                  Vade Tarihi *
                </label>
                <Input
                  id="ar-duedate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  disabled={isPending}
                  required
                  className="h-11 rounded-xl"
                />
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              className="min-h-10 rounded-xl"
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending} className="min-h-10 gap-2 rounded-xl">
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <ReceiptText className="size-4" aria-hidden="true" />
              )}
              <span>Alacak Ekle</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
