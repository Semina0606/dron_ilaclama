"use client";

import { useState, useTransition } from "react";
import { Loader2, RotateCcw } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { formatMoneyTR } from "@/lib/format";
import { reverseTransactionAction } from "@/server/actions/finance.actions";
import type { TransactionRowDTO } from "@/server/services/finance-query.service";

export interface ReverseTransactionDialogProps {
  transaction: TransactionRowDTO | null;
  onOpenChange: (open: boolean) => void;
  onReversed: () => void;
}

export function ReverseTransactionDialog({
  transaction,
  onOpenChange,
  onReversed,
}: ReverseTransactionDialogProps) {
  return (
    <Dialog open={Boolean(transaction)} onOpenChange={onOpenChange}>
      {transaction ? (
        <ReverseTransactionDialogInner
          key={transaction.id}
          transaction={transaction}
          onOpenChange={onOpenChange}
          onReversed={onReversed}
        />
      ) : null}
    </Dialog>
  );
}

function ReverseTransactionDialogInner({
  transaction,
  onOpenChange,
  onReversed,
}: {
  transaction: TransactionRowDTO;
  onOpenChange: (open: boolean) => void;
  onReversed: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await reverseTransactionAction({
        id: transaction.id,
        reason,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      toast.success("Ters kayıt oluşturuldu.");
      onOpenChange(false);
      onReversed();
    });
  }

  return (
    <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <RotateCcw className="size-4 text-[var(--danger)]" aria-hidden="true" />
            <span>Ters Kayıt Oluştur</span>
          </DialogTitle>
          <DialogDescription>
            Muhasebe kayıtları silinmez. Bu işlem için{" "}
            <strong className="tabular-nums">
              {transaction ? formatMoneyTR(transaction.amount) : ""}
            </strong>{" "}
            tutarında ters kayıt oluşturulacak ve varsa alacak dağıtımları geri
            alınacaktır.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger-ink)]"
            >
              {error}
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
              Ters Kayıt Nedeni
            </label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Örn. Tutar hatalı girildi, banka iadesi..."
              required
              minLength={3}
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
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Ters Kayıt Oluştur</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
