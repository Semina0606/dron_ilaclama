"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { BusinessLogoCard } from "@/components/settings/business-logo-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPhoneTR } from "@/lib/format";
import { updateBusinessProfileAction } from "@/server/actions/business-profile.actions";
import type { BusinessProfileDTO } from "@/server/services/business-profile.service";

export interface BusinessProfileFormProps {
  initialProfile: BusinessProfileDTO;
}

export function BusinessProfileForm({
  initialProfile,
}: BusinessProfileFormProps) {
  const [companyName, setCompanyName] = useState(initialProfile.companyName);
  const [phone, setPhone] = useState(
    initialProfile.phone ? formatPhoneTR(initialProfile.phone) : "",
  );
  const [address, setAddress] = useState(initialProfile.address);
  const [iban, setIban] = useState(initialProfile.iban);
  const [smsSignature, setSmsSignature] = useState(initialProfile.smsSignature);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, startSaving] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startSaving(async () => {
      const result = await updateBusinessProfileAction({
        companyName,
        phone,
        address,
        iban,
        smsSignature,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        toast.error(result.error.message);
        return;
      }

      setCompanyName(result.data.companyName);
      setPhone(result.data.phone ? formatPhoneTR(result.data.phone) : "");
      setAddress(result.data.address);
      setIban(result.data.iban);
      setSmsSignature(result.data.smsSignature);
      toast.success("İşletme profili kaydedildi.");
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)] lg:col-span-8"
      >
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">
            İşletme Bilgileri
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Makbuz, teklif, PDF rapor ve SMS bildirimlerinde kullanılacak temel
            bilgiler.
          </p>
        </div>

        {formError ? (
          <div
            role="alert"
            className="rounded-[14px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]"
          >
            {formError}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="companyName"
              className="block text-sm font-semibold text-[var(--text)]"
            >
              İşletme Unvanı
            </label>
            <Input
              id="companyName"
              name="companyName"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Örn. DROTAR Tarımsal İlaçlama Ltd. Şti."
              aria-invalid={Boolean(fieldErrors.companyName)}
              disabled={isSaving}
              required
            />
            {fieldErrors.companyName ? (
              <p className="text-xs font-medium text-[var(--danger-ink)]">
                {fieldErrors.companyName[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="phone"
              className="block text-sm font-semibold text-[var(--text)]"
            >
              Telefon
            </label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0 532 123 45 67"
              aria-invalid={Boolean(fieldErrors.phone)}
              disabled={isSaving}
            />
            {fieldErrors.phone ? (
              <p className="text-xs font-medium text-[var(--danger-ink)]">
                {fieldErrors.phone[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="smsSignature"
              className="block text-sm font-semibold text-[var(--text)]"
            >
              SMS İmzası
            </label>
            <Input
              id="smsSignature"
              name="smsSignature"
              value={smsSignature}
              onChange={(e) => setSmsSignature(e.target.value)}
              placeholder="Örn. DROTAR"
              maxLength={40}
              aria-invalid={Boolean(fieldErrors.smsSignature)}
              disabled={isSaving}
            />
            {fieldErrors.smsSignature ? (
              <p className="text-xs font-medium text-[var(--danger-ink)]">
                {fieldErrors.smsSignature[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="iban"
              className="block text-sm font-semibold text-[var(--text)]"
            >
              IBAN
            </label>
            <Input
              id="iban"
              name="iban"
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              placeholder="TR00 0000 0000 0000 0000 0000 00"
              aria-invalid={Boolean(fieldErrors.iban)}
              disabled={isSaving}
              className="font-mono text-sm"
            />
            {fieldErrors.iban ? (
              <p className="text-xs font-medium text-[var(--danger-ink)]">
                {fieldErrors.iban[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="address"
              className="block text-sm font-semibold text-[var(--text)]"
            >
              Adres
            </label>
            <Textarea
              id="address"
              name="address"
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="İşletme adresi, ilçe ve il bilgisi"
              aria-invalid={Boolean(fieldErrors.address)}
              disabled={isSaving}
              className="rounded-[14px] border-[var(--control-border)] bg-[var(--surface)]"
            />
            {fieldErrors.address ? (
              <p className="text-xs font-medium text-[var(--danger-ink)]">
                {fieldErrors.address[0]}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={isSaving}>
            {isSaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            <span>{isSaving ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}</span>
          </Button>
        </div>
      </form>

      <BusinessLogoCard initialLogoUrl={initialProfile.logoUrl} />
    </div>
  );
}
