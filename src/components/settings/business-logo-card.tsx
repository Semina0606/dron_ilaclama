"use client";

import { useRef, useState, useTransition } from "react";
import { Building2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { uploadBusinessLogoAction } from "@/server/actions/business-profile.actions";

export interface BusinessLogoCardProps {
  initialLogoUrl: string | null;
}

export function BusinessLogoCard({ initialLogoUrl }: BusinessLogoCardProps) {
  const [logoUrl, setLogoUrl] = useState<string | null>(initialLogoUrl);
  const [isUploading, startUploading] = useTransition();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleLogoChange(file: File | undefined) {
    if (!file) return;
    const formData = new FormData();
    formData.set("logo", file);

    startUploading(async () => {
      const result = await uploadBusinessLogoAction(formData);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setLogoUrl(result.data.logoUrl);
      toast.success("İşletme logosu güncellendi.");
    });
  }

  return (
    <section className="flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)] lg:col-span-4">
      <div className="space-y-2">
        <h2 className="text-lg font-bold text-[var(--text)]">İşletme Logosu</h2>
        <p className="text-sm text-[var(--text-muted)]">
          JPEG, PNG veya WebP biçiminde en fazla 5 MB. Görsel EXIF verisi
          otomatik temizlenip özel depolamaya kaydedilir.
        </p>
      </div>

      <div className="flex h-44 items-center justify-center rounded-[16px] border border-dashed border-[var(--border)] bg-[var(--surface-2)]/60 p-4">
        {logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt="İşletme logosu önizlemesi"
            className="max-h-36 max-w-full rounded-lg object-contain"
          />
        ) : (
          <div className="flex flex-col items-center gap-2 text-center text-[var(--text-muted)]">
            <Building2 className="size-10 opacity-60" aria-hidden="true" />
            <span className="text-xs">Henüz logo yüklenmedi</span>
          </div>
        )}
      </div>

      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          id="business-logo-upload"
          disabled={isUploading}
          onChange={(e) => handleLogoChange(e.target.files?.[0])}
        />
        <Button
          type="button"
          variant="outline"
          disabled={isUploading}
          className="w-full"
          onClick={() => fileInputRef.current?.click()}
        >
          {isUploading ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="size-4" aria-hidden="true" />
          )}
          <span>{isUploading ? "Yükleniyor..." : "Logo Seç ve Yükle"}</span>
        </Button>
      </div>
    </section>
  );
}
