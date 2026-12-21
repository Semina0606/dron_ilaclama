"use client";

import { useState, useTransition, type ChangeEvent } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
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
import { formatPhoneTR } from "@/lib/format";
import {
  commitCustomerImportAction,
  previewCustomerImportAction,
} from "@/server/actions/customer-import.actions";
import type { CustomerImportPreview } from "@/server/services/customer-import.service";

export interface CustomerImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported?: () => void;
}

export function CustomerImportDialog({
  open,
  onOpenChange,
  onImported,
}: CustomerImportDialogProps) {
  const [preview, setPreview] = useState<CustomerImportPreview | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [isParsing, startParsing] = useTransition();
  const [isCommitting, startCommitting] = useTransition();

  const busy = isParsing || isCommitting;

  function resetState() {
    setPreview(null);
    setErrorMsg(null);
    setFileName("");
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setPreview(null);
    setFileName(file.name);

    const formData = new FormData();
    formData.append("file", file);

    startParsing(async () => {
      const result = await previewCustomerImportAction(formData);
      if (!result.ok) {
        setErrorMsg(result.error.message);
        toast.error(result.error.message);
        return;
      }
      setPreview(result.data);
    });
  }

  function handleCommit() {
    if (!preview || preview.validRows.length === 0) return;
    setErrorMsg(null);

    startCommitting(async () => {
      const result = await commitCustomerImportAction({
        rows: preview.validRows,
      });
      if (!result.ok) {
        setErrorMsg(result.error.message);
        toast.error(result.error.message);
        return;
      }
      toast.success(`${result.data.importedCount} müşteri başarıyla içe aktarıldı.`);
      resetState();
      onOpenChange(false);
      onImported?.();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) {
          if (!next) resetState();
          onOpenChange(next);
        }
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[var(--text)]">
            <FileSpreadsheet className="size-5 text-[var(--primary)]" aria-hidden="true" />
            <span>Excel / CSV Toplu Müşteri Aktarımı</span>
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            Örnek şablonu indirin, müşterilerinizi doldurun ve yükleyin. En fazla 2.000 satır, 5 MB.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
            <div className="text-sm text-[var(--text)]">
              <p className="font-semibold">1. Şablonu İndirin</p>
              <p className="text-xs text-[var(--text-muted)]">
                Zorunlu sütunlar: Ad Soyad, Telefon, Bölge.
              </p>
            </div>
            <a
              href="/api/customers/import-template"
              download="drotar-musteri-sablonu.xlsx"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-ink)]"
            >
              <Download className="size-4" aria-hidden="true" />
              <span>Şablon İndir (.xlsx)</span>
            </a>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="customer-import-file"
              className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[var(--control-border)] bg-[var(--surface)] px-4 py-5 text-center transition-colors hover:border-[var(--primary)]"
            >
              {isParsing ? (
                <Loader2 className="size-6 animate-spin text-[var(--primary)]" aria-hidden="true" />
              ) : (
                <Upload className="size-6 text-[var(--text-muted)]" aria-hidden="true" />
              )}
              <span className="text-sm font-semibold text-[var(--text)]">
                {isParsing
                  ? "Dosya inceleniyor..."
                  : fileName || "2. Excel (.xlsx) veya CSV (.csv) dosyası seçin"}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                Yükleme sonrası önizleme ve satır bazlı hata raporu gösterilir.
              </span>
              <input
                id="customer-import-file"
                type="file"
                accept=".xlsx,.csv"
                onChange={handleFileChange}
                disabled={busy}
                className="sr-only"
              />
            </label>
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
            >
              {errorMsg}
            </div>
          ) : null}

          {preview ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)] p-3">
                  <p className="text-xs text-[var(--text-muted)]">Toplam Satır</p>
                  <p className="text-lg font-bold tabular-nums text-[var(--text)]">
                    {preview.totalRows}
                  </p>
                </div>
                <div className="rounded-[12px] bg-[var(--primary-soft)] p-3">
                  <p className="text-xs text-[var(--primary-ink)]">Aktarılabilir</p>
                  <p className="flex items-center justify-center gap-1 text-lg font-bold tabular-nums text-[var(--primary-ink)]">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    {preview.validRows.length}
                  </p>
                </div>
                <div className="rounded-[12px] bg-[var(--danger-soft)] p-3">
                  <p className="text-xs text-[var(--danger-ink)]">Hatalı / Mükerrer</p>
                  <p className="flex items-center justify-center gap-1 text-lg font-bold tabular-nums text-[var(--danger-ink)]">
                    <AlertTriangle className="size-4" aria-hidden="true" />
                    {preview.errorRows.length}
                  </p>
                </div>
              </div>

              {preview.errorRows.length > 0 ? (
                <div className="rounded-[12px] border border-[var(--danger)]/40 bg-[var(--danger-soft)]/60 p-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--danger-ink)]">
                    Hatalı Satırlar (Aktarılmayacak)
                  </p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto text-xs text-[var(--danger-ink)]">
                    {preview.errorRows.slice(0, 50).map((err) => (
                      <p key={err.rowNumber}>
                        <strong>Satır {err.rowNumber}:</strong> {err.fullName || "(Ad yok)"} ·{" "}
                        {err.phone || "(Tel yok)"} — {err.errors.join(" ")}
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}

              {preview.validRows.length > 0 ? (
                <div className="rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                    Önizleme (İlk {Math.min(5, preview.validRows.length)} geçerli kayıt)
                  </p>
                  <ul className="space-y-1 text-xs text-[var(--text)]">
                    {preview.validRows.slice(0, 5).map((row) => (
                      <li key={row.rowNumber} className="flex flex-wrap justify-between gap-2">
                        <span className="font-semibold">{row.fullName}</span>
                        <span className="tabular-nums text-[var(--text-muted)]">
                          {formatPhoneTR(row.phone)} · {row.region}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Kapat
          </Button>
          <Button
            type="button"
            disabled={busy || !preview || preview.validRows.length === 0}
            onClick={handleCommit}
          >
            {isCommitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            <span>
              {isCommitting
                ? "Aktarılıyor..."
                : `${preview?.validRows.length ?? 0} Müşteriyi İçe Aktar`}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
