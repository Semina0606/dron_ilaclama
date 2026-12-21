"use client";

import { useState, useTransition } from "react";
import { ExternalLink, FileText, Loader2, Upload } from "lucide-react";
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
import {
  getTransactionReceiptUrlAction,
  uploadTransactionReceiptAction,
} from "@/server/actions/finance-advanced.actions";
import type { TransactionRowDTO } from "@/server/services/finance-query.service";

export interface ReceiptDialogProps {
  transaction: TransactionRowDTO | null;
  onOpenChange: (open: boolean) => void;
  onUploaded: () => void;
}

export function ReceiptDialog({
  transaction,
  onOpenChange,
  onUploaded,
}: ReceiptDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleViewExisting() {
    if (!transaction) return;
    setError(null);
    startTransition(async () => {
      const res = await getTransactionReceiptUrlAction({
        transactionId: transaction.id,
      });
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setSignedUrl(res.data.url);
      window.open(res.data.url, "_blank", "noopener,noreferrer");
    });
  }

  function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!transaction || !selectedFile) return;
    setError(null);

    const fd = new FormData();
    fd.append("transactionId", transaction.id);
    fd.append("receipt", selectedFile);

    startTransition(async () => {
      const res = await uploadTransactionReceiptAction(fd);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      toast.success("Fiş/fotoğraf güvenli depolamaya yüklendi.");
      setSelectedFile(null);
      setSignedUrl(res.data.url);
      onUploaded();
    });
  }

  return (
    <Dialog
      open={Boolean(transaction)}
      onOpenChange={(open) => {
        if (!open) {
          setSelectedFile(null);
          setSignedUrl(null);
          setError(null);
        }
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="size-4 text-[var(--primary)]" aria-hidden="true" />
            <span>Fiş / Fatura Belgesi</span>
          </DialogTitle>
          <DialogDescription>
            JPEG, PNG, WebP veya PDF (en fazla 5 MB). Görsellerin EXIF/GPS
            bilgisi otomatik temizlenir ve kısa ömürlü imzalı URL ile açılır.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger-ink)]"
            >
              {error}
            </div>
          ) : null}

          {transaction?.receiptFileId ? (
            <div className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3">
              <span className="text-xs font-medium text-[var(--text)]">
                Yüklü belge mevcut
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={handleViewExisting}
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span>İmzalı Bağlantıyla Aç</span>
              </Button>
            </div>
          ) : null}

          {signedUrl ? (
            <p className="text-xs text-[var(--text-muted)]">
              İmzalı bağlantı 5 dakika geçerlidir.
            </p>
          ) : null}

          <form onSubmit={handleUpload} className="space-y-3">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="block w-full text-sm text-[var(--text-muted)] file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-[var(--primary-soft)] file:px-3 file:text-xs file:font-semibold file:text-[var(--primary-ink)]"
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Kapat
              </Button>
              <Button type="submit" disabled={isPending || !selectedFile}>
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="size-4" aria-hidden="true" />
                )}
                <span>Belgeyi Yükle</span>
              </Button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
