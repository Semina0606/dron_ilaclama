"use client";

import { useState, useTransition, type FormEvent } from "react";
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
  createFieldAction,
  updateFieldAction,
} from "@/server/actions/customer.actions";
import type { FieldDTO } from "@/server/services/customer.service";

export interface FieldFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  field?: FieldDTO | null;
  onSaved?: () => void;
}

export function FieldFormDialog(props: FieldFormDialogProps) {
  if (!props.open) return null;
  return <FieldFormDialogInner key={props.field?.id ?? "new"} {...props} />;
}

function FieldFormDialogInner({
  open,
  onOpenChange,
  customerId,
  field,
  onSaved,
}: FieldFormDialogProps) {
  const isEdit = Boolean(field);
  const [name, setName] = useState(field?.name ?? "");
  const [areaDecare, setAreaDecare] = useState(field?.areaDecare ?? "");
  const [cropType, setCropType] = useState(field?.cropType ?? "");
  const [locationText, setLocationText] = useState(field?.locationText ?? "");
  const [lat, setLat] = useState(field?.lat ?? "");
  const [lng, setLng] = useState(field?.lng ?? "");
  const [sensitiveNeighborNote, setSensitiveNeighborNote] = useState(
    field?.sensitiveNeighborNote ?? "",
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const payload = {
        customerId,
        name,
        areaDecare,
        cropType,
        locationText,
        lat,
        lng,
        sensitiveNeighborNote,
      };
      const result = isEdit && field
        ? await updateFieldAction({ id: field.id, ...payload })
        : await createFieldAction(payload);

      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        toast.error(result.error.message);
        return;
      }

      toast.success(isEdit ? "Tarla güncellendi." : "Yeni tarla eklendi.");
      onOpenChange(false);
      onSaved?.();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[var(--text)]">
            {isEdit ? "Tarlayı Düzenle" : "Yeni Tarla Ekle"}
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            Dönüm, ürün türü, konum ve varsa hassas komşu uyarısını kaydedin.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="field-name" className="block text-sm font-semibold text-[var(--text)]">
                Tarla Adı *
              </label>
              <Input
                id="field-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn. Ova Parsel 14"
                aria-invalid={Boolean(fieldErrors.name)}
                disabled={isPending}
                required
              />
              {fieldErrors.name ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">{fieldErrors.name[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="field-decare" className="block text-sm font-semibold text-[var(--text)]">
                Alan (Dönüm) *
              </label>
              <Input
                id="field-decare"
                inputMode="decimal"
                value={areaDecare}
                onChange={(e) => setAreaDecare(e.target.value)}
                placeholder="Örn. 42,50"
                aria-invalid={Boolean(fieldErrors.areaDecare)}
                disabled={isPending}
                required
              />
              {fieldErrors.areaDecare ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">
                  {fieldErrors.areaDecare[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="field-crop" className="block text-sm font-semibold text-[var(--text)]">
                Ürün Türü *
              </label>
              <Input
                id="field-crop"
                value={cropType}
                onChange={(e) => setCropType(e.target.value)}
                placeholder="Örn. Çeltik, Mısır, Buğday"
                aria-invalid={Boolean(fieldErrors.cropType)}
                disabled={isPending}
                required
              />
              {fieldErrors.cropType ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">
                  {fieldErrors.cropType[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="field-location" className="block text-sm font-semibold text-[var(--text)]">
                Konum / Ada-Parsel Tarifi
              </label>
              <Input
                id="field-location"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="Örn. Altınova Mahallesi, Köprü yanı 104/12"
                disabled={isPending}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="field-lat" className="block text-sm font-semibold text-[var(--text)]">
                Enlem (Lat)
              </label>
              <Input
                id="field-lat"
                inputMode="decimal"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="41.568100"
                aria-invalid={Boolean(fieldErrors.lat)}
                disabled={isPending}
              />
              {fieldErrors.lat ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">{fieldErrors.lat[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="field-lng" className="block text-sm font-semibold text-[var(--text)]">
                Boylam (Lng)
              </label>
              <Input
                id="field-lng"
                inputMode="decimal"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="35.906900"
                aria-invalid={Boolean(fieldErrors.lng)}
                disabled={isPending}
              />
              {fieldErrors.lng ? (
                <p className="text-xs font-medium text-[var(--danger-ink)]">{fieldErrors.lng[0]}</p>
              ) : null}
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="field-neighbor"
                className="block text-sm font-semibold text-[var(--text)]"
              >
                Hassas Komşu Uyarısı (Arılık / Organik Ürün / Yerleşim)
              </label>
              <Textarea
                id="field-neighbor"
                rows={2}
                value={sensitiveNeighborNote}
                onChange={(e) => setSensitiveNeighborNote(e.target.value)}
                placeholder="Örn. Kuzey sınırda 200 m mesafede arı kovanları var — rüzgar yönüne dikkat."
                disabled={isPending}
                className="rounded-[12px] border-[var(--control-border)] bg-[var(--surface)]"
              />
            </div>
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
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              <span>{isPending ? "Kaydediliyor..." : isEdit ? "Güncelle" : "Tarla Ekle"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
