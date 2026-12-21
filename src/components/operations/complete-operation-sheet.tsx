"use client";

import { useState, useTransition } from "react";
import {
  Camera,
  CheckCircle2,
  Info,
  Loader2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/shared/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTR } from "@/lib/date";
import { uploadOperationPhotoAction } from "@/server/actions/operation.actions";
import { completeOperationWithLogAction } from "@/server/actions/spray-log.actions";
import type {
  OperationDTO,
  OperationPhotoTag,
} from "@/server/services/operation-types";

export interface CompleteOperationSheetProps {
  operation: OperationDTO | null;
  suggestedFollowUpDays?: number | null;
  onOpenChange: (open: boolean) => void;
  onCompleted: () => void;
}

export function CompleteOperationSheet(props: CompleteOperationSheetProps) {
  if (!props.operation) return null;
  return (
    <CompleteOperationSheetInner
      key={props.operation.id}
      operation={props.operation}
      suggestedFollowUpDays={props.suggestedFollowUpDays ?? null}
      onOpenChange={props.onOpenChange}
      onCompleted={props.onCompleted}
    />
  );
}

function CompleteOperationSheetInner({
  operation,
  suggestedFollowUpDays,
  onOpenChange,
  onCompleted,
}: {
  operation: OperationDTO;
  suggestedFollowUpDays: number | null;
  onOpenChange: (open: boolean) => void;
  onCompleted: () => void;
}) {
  const [includeLog, setIncludeLog] = useState(true);
  const [productName, setProductName] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [dosePerDecare, setDosePerDecare] = useState("");
  const [waterPerDecare, setWaterPerDecare] = useState("");
  const [targetPest, setTargetPest] = useState("");
  const [windKmh, setWindKmh] = useState(operation.weatherWindKmh ?? "");
  const [tempC, setTempC] = useState(operation.weatherTempC ?? "");
  const [preHarvestDays, setPreHarvestDays] = useState("");
  const [notes, setNotes] = useState("");
  const [followUpDays, setFollowUpDays] = useState(
    suggestedFollowUpDays ? String(suggestedFollowUpDays) : "",
  );
  const [photoTag, setPhotoTag] = useState<OperationPhotoTag>("AFTER");
  const [uploadedCount, setUploadedCount] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isUploading, startUploading] = useTransition();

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
      setUploadedCount((c) => c + 1);
      toast.success(
        `${photoTag === "BEFORE" ? "Önce" : "Sonra"} fotoğrafı yüklendi.`,
      );
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const hasLogInput =
      includeLog &&
      (productName.trim() || dosePerDecare.trim() || waterPerDecare.trim());

    startTransition(async () => {
      const res = await completeOperationWithLogAction({
        id: operation.id,
        sprayLog: hasLogInput
          ? {
              productName,
              registrationNo: registrationNo || undefined,
              dosePerDecare,
              waterPerDecare,
              targetPest: targetPest || undefined,
              windKmh: windKmh || null,
              tempC: tempC || null,
              preHarvestDays: preHarvestDays.trim() || null,
              notes: notes || undefined,
            }
          : null,
        followUpDays: followUpDays.trim() || null,
        followUpReason: followUpDays.trim()
          ? `${operation.fieldCropType} — ${followUpDays.trim()} gün sonra tekrar ilaçlama`
          : undefined,
      });

      if (!res.ok) {
        setFormError(res.error.message);
        return;
      }

      toast.success("Operasyon tamamlandı ve kayıtlar işlendi.");
      onOpenChange(false);
      onCompleted();
    });
  }

  return (
    <BottomSheet
      open
      onOpenChange={(next) => !isPending && !isUploading && onOpenChange(next)}
      title="Operasyonu Tamamla & Kayıt Defteri"
      description={`${operation.customerName} · ${operation.fieldName} (${formatDateTR(operation.operationDate)})`}
      footer={
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-12"
            disabled={isPending || isUploading}
            onClick={() => onOpenChange(false)}
          >
            Vazgeç
          </Button>
          <Button
            type="submit"
            form="complete-op-form"
            className="min-h-12"
            disabled={isPending || isUploading}
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            <span>Tamamla ve Kaydet</span>
          </Button>
        </div>
      }
    >
      <form id="complete-op-form" onSubmit={handleSubmit} className="space-y-4">
        {formError ? (
          <div
            role="alert"
            className="rounded-[12px] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
          >
            {formError}
          </div>
        ) : null}

        <div className="flex items-start gap-2 rounded-[12px] bg-[var(--info-soft)] px-3.5 py-2.5 text-xs text-[var(--info-ink)]">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Ürün, doz ve hasat öncesi bekleme süresi etiket bilgisine göre
            kullanıcı tarafından girilir; uygulama mevzuat değerlendirmesi yapmaz.
          </span>
        </div>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm font-semibold text-[var(--text)]">
          <input
            type="checkbox"
            className="size-5 accent-[var(--primary)]"
            checked={includeLog}
            onChange={(e) => setIncludeLog(e.target.checked)}
          />
          <span>İlaçlama kayıt defteri girdisi ekle</span>
        </label>

        {includeLog ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="sl-product" className="text-xs font-semibold">
                Ürün Adı *
              </label>
              <Input
                id="sl-product"
                className="min-h-11"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Örn: Fungisit X 250 EC"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sl-reg" className="text-xs font-semibold">
                Ruhsat No (opsiyonel)
              </label>
              <Input
                id="sl-reg"
                className="min-h-11"
                value={registrationNo}
                onChange={(e) => setRegistrationNo(e.target.value)}
                placeholder="Örn: 12345"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sl-dose" className="text-xs font-semibold">
                Dönüm Başına Doz *
              </label>
              <Input
                id="sl-dose"
                className="min-h-11"
                inputMode="decimal"
                value={dosePerDecare}
                onChange={(e) => setDosePerDecare(e.target.value)}
                placeholder="Örn: 0.15"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sl-water" className="text-xs font-semibold">
                Dönüm Başına Su (L) *
              </label>
              <Input
                id="sl-water"
                className="min-h-11"
                inputMode="decimal"
                value={waterPerDecare}
                onChange={(e) => setWaterPerDecare(e.target.value)}
                placeholder="Örn: 2.0"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sl-pest" className="text-xs font-semibold">
                Hedef Zararlı / Hastalık
              </label>
              <Input
                id="sl-pest"
                className="min-h-11"
                value={targetPest}
                onChange={(e) => setTargetPest(e.target.value)}
                placeholder="Örn: Süne / Pas hastalığı"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sl-phi" className="text-xs font-semibold">
                Hasat Öncesi Bekleme (gün)
              </label>
              <Input
                id="sl-phi"
                className="min-h-11"
                inputMode="numeric"
                value={preHarvestDays}
                onChange={(e) => setPreHarvestDays(e.target.value)}
                placeholder="Örn: 14"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sl-wind" className="text-xs font-semibold">
                Rüzgâr (km/sa)
              </label>
              <Input
                id="sl-wind"
                className="min-h-11"
                inputMode="decimal"
                value={windKmh}
                onChange={(e) => setWindKmh(e.target.value)}
                placeholder="Örn: 8.5"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sl-temp" className="text-xs font-semibold">
                Sıcaklık (°C)
              </label>
              <Input
                id="sl-temp"
                className="min-h-11"
                inputMode="decimal"
                value={tempC}
                onChange={(e) => setTempC(e.target.value)}
                placeholder="Örn: 22.0"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="sl-notes" className="text-xs font-semibold">
                Kayıt Notu
              </label>
              <Textarea
                id="sl-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Uygulama notları..."
              />
            </div>
          </div>
        ) : null}

        <div className="space-y-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text)]">
              <Camera className="size-4" aria-hidden="true" />
              Önce / Sonra Fotoğraf ({uploadedCount} eklendi · maks. 6)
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
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-ink)]">
                {isUploading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="size-4" aria-hidden="true" />
                )}
                <span>Foto Seç</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={isUploading}
                  onChange={handlePhotoUpload}
                />
              </label>
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            GPS/EXIF verisi otomatik silinir. Müşteri yalnız kendi operasyon
            fotoğraflarını portalda görür.
          </p>
        </div>

        <div className="space-y-1">
          <label htmlFor="sl-followup" className="text-xs font-semibold">
            Tekrar İlaçlama Takibi (opsiyonel · kaç gün sonra?)
          </label>
          <Input
            id="sl-followup"
            className="min-h-11"
            inputMode="numeric"
            value={followUpDays}
            onChange={(e) => setFollowUpDays(e.target.value)}
            placeholder="Boş bırakılabilir (ör: 15)"
          />
        </div>
      </form>
    </BottomSheet>
  );
}
