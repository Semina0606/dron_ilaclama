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
import { Textarea } from "@/components/ui/textarea";
import { cancelOperationAction } from "@/server/actions/operation.actions";
import type { OperationDTO } from "@/server/services/operation-types";

export interface OperationCancelDialogProps {
  operation: OperationDTO | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export function OperationCancelDialog({
  operation,
  onOpenChange,
  onSuccess,
}: OperationCancelDialogProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClose(next: boolean) {
    if (isPending) return;
    if (!next) {
      setReason("");
      setError(null);
    }
    onOpenChange(next);
  }

  function handleSubmit() {
    if (!operation) return;
    setError(null);
    startTransition(async () => {
      const res = await cancelOperationAction({
        id: operation.id,
        cancelReason: reason,
      });
      if (!res.ok) {
        setError(res.error.fieldErrors?.cancelReason?.[0] ?? res.error.message);
        return;
      }
      toast.success("Operasyon iptal edildi.");
      setReason("");
      onOpenChange(false);
      onSuccess();
    });
  }

  return (
    <Dialog open={Boolean(operation)} onOpenChange={handleClose}>
      <DialogContent showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>Operasyonu İptal Et</DialogTitle>
          <DialogDescription>
            {operation
              ? `${operation.customerName} — ${operation.fieldName} operasyonu iptal olarak işaretlenecek ve denetim kaydına yazılacaktır.`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label
            htmlFor="op-cancel-reason"
            className="text-sm font-semibold text-[var(--text)]"
          >
            İptal Nedeni *
          </label>
          <Textarea
            id="op-cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Örn: Şiddetli rüzgar nedeniyle ertelendi / müşteri iptali..."
            rows={3}
            aria-invalid={Boolean(error)}
          />
          {error ? (
            <p role="alert" className="text-xs font-medium text-[var(--danger-ink)]">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => handleClose(false)}
          >
            Vazgeç
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={handleSubmit}
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            <span>İptali Onayla</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
