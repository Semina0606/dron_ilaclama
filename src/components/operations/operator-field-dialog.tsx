"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, Camera, ExternalLink, Loader2, Upload } from "lucide-react";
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
import {
  getOperationPhotosAction,
  operatorUpdateOperationAction,
  uploadOperationPhotoAction,
} from "@/server/actions/operation.actions";
import type {
  OperationDTO,
  OperationPhotoDTO,
} from "@/server/services/operation-types";

export interface OperatorFieldDialogProps {
  operation: OperationDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function OperatorFieldDialog(props: OperatorFieldDialogProps) {
  if (!props.operation) return null;
  return (
    <OperatorFieldDialogInner
      key={props.operation.id}
      operation={props.operation}
      onOpenChange={props.onOpenChange}
      onSaved={props.onSaved}
    />
  );
}

function OperatorFieldDialogInner({
  operation,
  onOpenChange,
  onSaved,
}: {
  operation: OperationDTO;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [durationHours, setDurationHours] = useState(operation.durationHours);
  const [travelHours, setTravelHours] = useState(operation.travelHours ?? "");
  const [sprayedDecare, setSprayedDecare] = useState(operation.sprayedDecare);
  const [notes, setNotes] = useState(operation.notes);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<OperationPhotoDTO[]>([]);
  const [photoTag, setPhotoTag] = useState<"BEFORE" | "AFTER">("AFTER");
  const [loadingPhotos, setLoadingPhotos] = useState(true);
  const [isSaving, startSaving] = useTransition();
  const [isUploading, startUploading] = useTransition();

  const isLocked =
    operation.status === "COMPLETED" || operation.status === "CANCELLED";

  useEffect(() => {
    let active = true;
    void getOperationPhotosAction({ operationId: operation.id }).then((res) => {
      if (!active) return;
      setLoadingPhotos(false);
      setPhotos(res.ok ? res.data : []);
    });
    return () => {
      active = false;
    };
  }, [operation.id]);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked) return;
    setFieldErrors({});
    setFormError(null);

    startSaving(async () => {
      const res = await operatorUpdateOperationAction({
        id: operation.id,
        durationHours,
        travelHours: travelHours.trim() || null,
        sprayedDecare,
        notes,
      });

      if (!res.ok) {
        setFormError(res.error.message);
        setFieldErrors(res.error.fieldErrors ?? {});
        return;
      }

      toast.success("Saha bilgileri güncellendi.");
      onOpenChange(false);
      onSaved();
    });
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    startUploading(async () => {
      const fd = new FormData();
      fd.set("operationId", operation.id);
      fd.set("tag", photoTag);
      fd.set("photo", file);

      const res = await uploadOperationPhotoAction(fd);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setPhotos((prev) => [res.data, ...prev]);
      toast.success("Operasyon fotoğrafı güvenle yüklendi (EXIF temizlendi).");
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(next) => !isSaving && !isUploading && onOpenChange(next)}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Saha Güncelleme &amp; Fotoğraflar</DialogTitle>
          <DialogDescription>
            {operation.customerName} · {operation.fieldName} (
            {formatDateTR(operation.operationDate)})
          </DialogDescription>
        </DialogHeader>

        {operation.sensitiveNeighborNote ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-ink)]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>Hassas Komşu Uyarısı: {operation.sensitiveNeighborNote}</span>
          </div>
        ) : null}

        <form onSubmit={handleSave} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-[var(--radius-input)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="op-field-decare" className="text-xs font-semibold">
                İlaçlanan Dönüm *
              </label>
              <Input
                id="op-field-decare"
                value={sprayedDecare}
                onChange={(e) => setSprayedDecare(e.target.value)}
                disabled={isLocked || isSaving}
                inputMode="decimal"
                aria-invalid={Boolean(fieldErrors.sprayedDecare)}
              />
              {fieldErrors.sprayedDecare?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.sprayedDecare[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <label htmlFor="op-field-hours" className="text-xs font-semibold">
                Uçuş/Çalışma (saat) *
              </label>
              <Input
                id="op-field-hours"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                disabled={isLocked || isSaving}
                inputMode="decimal"
                aria-invalid={Boolean(fieldErrors.durationHours)}
              />
              {fieldErrors.durationHours?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.durationHours[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <label htmlFor="op-field-travel" className="text-xs font-semibold">
                Yol/Hazırlık (saat)
              </label>
              <Input
                id="op-field-travel"
                value={travelHours}
                onChange={(e) => setTravelHours(e.target.value)}
                disabled={isLocked || isSaving}
                inputMode="decimal"
                placeholder="0.00"
                aria-invalid={Boolean(fieldErrors.travelHours)}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="op-field-notes" className="text-xs font-semibold">
              Saha Notları
            </label>
            <Textarea
              id="op-field-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              disabled={isLocked || isSaving}
              placeholder="Rüzgar durumu, tarla koşulları, uygulama notları..."
            />
          </div>

          <div className="space-y-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text)]">
                <Camera className="size-4" aria-hidden="true" />
                Saha Fotoğrafları ({photos.length}/6)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={photoTag === "BEFORE" ? "default" : "outline"}
                  onClick={() => setPhotoTag("BEFORE")}
                >
                  Önce
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={photoTag === "AFTER" ? "default" : "outline"}
                  onClick={() => setPhotoTag("AFTER")}
                >
                  Sonra
                </Button>
                <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-ink)]">
                  {isUploading ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Upload className="size-3.5" aria-hidden="true" />
                  )}
                  <span>Fotoğraf Ekle</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    disabled={isUploading || photos.length >= 6}
                    onChange={handlePhotoUpload}
                  />
                </label>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              JPEG, PNG veya WebP · en fazla 5 MB · GPS/EXIF verisi otomatik silinir.
            </p>
            {loadingPhotos ? (
              <p className="text-xs text-[var(--text-muted)]">Yükleniyor...</p>
            ) : photos.length > 0 ? (
              <ul className="space-y-1.5">
                {photos.map((photo, idx) => (
                  <li
                    key={photo.id}
                    className="flex items-center justify-between rounded-[8px] bg-[var(--surface)] px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-medium text-[var(--text)]">
                      {photo.tag === "BEFORE"
                        ? "Önce"
                        : photo.tag === "AFTER"
                          ? "Sonra"
                          : "Fotoğraf"}{" "}
                      #{photos.length - idx} ({photo.mime})
                    </span>
                    <a
                      href={photo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--primary-ink)] underline"
                    >
                      <span>Görüntüle</span>
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">
                Henüz fotoğraf eklenmedi.
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSaving}
              onClick={() => onOpenChange(false)}
            >
              Kapat
            </Button>
            {!isLocked ? (
              <Button type="submit" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Kaydet</span>
              </Button>
            ) : null}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
