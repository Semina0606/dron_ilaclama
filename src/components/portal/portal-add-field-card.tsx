"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2, MapPinPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createPortalFieldAction } from "@/server/actions/portal-appointment.actions";
import type { PortalFieldOption } from "@/components/portal/portal-appointments-client";

interface PortalAddFieldCardProps {
  onFieldAdded: (field: PortalFieldOption) => void;
  title?: string;
}

export function PortalAddFieldCard({
  onFieldAdded,
  title = "Önce Tarla Bilgisi Ekleyin",
}: PortalAddFieldCardProps) {
  const [name, setName] = useState("");
  const [areaDecare, setAreaDecare] = useState("");
  const [cropType, setCropType] = useState("");
  const [locationText, setLocationText] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    startTransition(async () => {
      const result = await createPortalFieldAction({
        name,
        areaDecare,
        cropType,
        locationText,
      });
      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }
      setName("");
      setAreaDecare("");
      setCropType("");
      setLocationText("");
      toast.success("Tarlanız eklendi. Artık randevu oluşturabilirsiniz.");
      onFieldAdded(result.data);
    });
  }

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/50 p-4">
      <div className="flex items-center gap-2">
        <MapPinPlus className="size-4 text-[var(--primary)]" aria-hidden="true" />
        <h3 className="text-sm font-bold text-[var(--text)]">{title}</h3>
      </div>
      <p className="text-xs text-[var(--text-muted)]">
        Randevu talep edebilmek için ilaçlama yapılacak tarlayı aşağıdan kaydedin.
      </p>

      {formError ? (
        <p role="alert" className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]">
          {formError}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="pf-name" className="block text-xs font-semibold text-[var(--text)]">
            Tarla adı *
          </label>
          <Input
            id="pf-name"
            placeholder="Örn. Kuzey Tarla"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isPending}
            required
            className="h-10 rounded-xl bg-[var(--surface)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pf-area" className="block text-xs font-semibold text-[var(--text)]">
            Alan (dönüm) *
          </label>
          <Input
            id="pf-area"
            placeholder="Örn. 45,5"
            inputMode="decimal"
            value={areaDecare}
            onChange={(e) => setAreaDecare(e.target.value)}
            disabled={isPending}
            required
            className="h-10 rounded-xl bg-[var(--surface)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pf-crop" className="block text-xs font-semibold text-[var(--text)]">
            Ürün türü *
          </label>
          <Input
            id="pf-crop"
            placeholder="Örn. Buğday, Mısır, Ayçiçeği"
            value={cropType}
            onChange={(e) => setCropType(e.target.value)}
            disabled={isPending}
            required
            className="h-10 rounded-xl bg-[var(--surface)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="pf-loc" className="block text-xs font-semibold text-[var(--text)]">
            Konum / köy <span className="font-normal text-[var(--text-muted)]">(isteğe bağlı)</span>
          </label>
          <Input
            id="pf-loc"
            placeholder="Örn. Polatlı Merkez"
            value={locationText}
            onChange={(e) => setLocationText(e.target.value)}
            disabled={isPending}
            className="h-10 rounded-xl bg-[var(--surface)]"
          />
        </div>

        <div className="sm:col-span-2">
          <Button type="submit" disabled={isPending} className="min-h-10 gap-2 rounded-xl px-4">
            {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <MapPinPlus className="size-4" aria-hidden="true" />}
            <span>Tarlayı Kaydet</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
