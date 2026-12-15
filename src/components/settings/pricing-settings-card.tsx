"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Calculator, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VAT_MODE_LABELS, type VatModeValue } from "@/lib/pricing";
import { updatePricingSettingsAction } from "@/server/actions/pricing.actions";
import type { PricingSettingsDTO } from "@/server/services/pricing.service";

const SELECT_CLASS =
  "flex min-h-11 w-full rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]";

export function PricingSettingsCard({
  initialPricing,
}: {
  initialPricing: PricingSettingsDTO;
}) {
  const [decareRate, setDecareRate] = useState(initialPricing.decareRate);
  const [hourlyRate, setHourlyRate] = useState(initialPricing.hourlyRate);
  const [vatRate, setVatRate] = useState(initialPricing.vatRate);
  const [vatMode, setVatMode] = useState<VatModeValue>(initialPricing.vatMode);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const res = await updatePricingSettingsAction({
        decareRate,
        hourlyRate,
        vatRate,
        vatMode,
      });

      if (!res.ok) {
        setFormError(res.error.message);
        setFieldErrors(res.error.fieldErrors ?? {});
        toast.error(res.error.message);
        return;
      }

      setDecareRate(res.data.decareRate);
      setHourlyRate(res.data.hourlyRate);
      setVatRate(res.data.vatRate);
      setVatMode(res.data.vatMode);
      toast.success("Genel fiyat tarifesi güncellendi.");
    });
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <Calculator className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Fiyatlandırma ve KDV Tarifesi
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Yeni operasyon ve tekliflerde geçerli olacak genel birim fiyatlar.
            Değişiklikler geçmiş operasyon tutarlarını etkilemez.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {formError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-input)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-ink)]"
          >
            {formError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="ps-decare" className="text-xs font-semibold">
              Dönüm Birim Fiyatı (₺) *
            </label>
            <Input
              id="ps-decare"
              value={decareRate}
              onChange={(e) => setDecareRate(e.target.value)}
              inputMode="decimal"
              placeholder="120.00"
              aria-invalid={Boolean(fieldErrors.decareRate)}
            />
            {fieldErrors.decareRate?.[0] ? (
              <p className="text-xs text-[var(--danger-ink)]">
                {fieldErrors.decareRate[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="ps-hourly" className="text-xs font-semibold">
              Saatlik Birim Fiyat (₺) *
            </label>
            <Input
              id="ps-hourly"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              inputMode="decimal"
              placeholder="1500.00"
              aria-invalid={Boolean(fieldErrors.hourlyRate)}
            />
            {fieldErrors.hourlyRate?.[0] ? (
              <p className="text-xs text-[var(--danger-ink)]">
                {fieldErrors.hourlyRate[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="ps-vat-rate" className="text-xs font-semibold">
              KDV Oranı (%) *
            </label>
            <Input
              id="ps-vat-rate"
              value={vatRate}
              onChange={(e) => setVatRate(e.target.value)}
              inputMode="decimal"
              placeholder="20.00"
              aria-invalid={Boolean(fieldErrors.vatRate)}
            />
            {fieldErrors.vatRate?.[0] ? (
              <p className="text-xs text-[var(--danger-ink)]">
                {fieldErrors.vatRate[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="ps-vat-mode" className="text-xs font-semibold">
              KDV Hesaplama Modu *
            </label>
            <select
              id="ps-vat-mode"
              value={vatMode}
              onChange={(e) => setVatMode(e.target.value as VatModeValue)}
              className={SELECT_CLASS}
            >
              {Object.entries(VAT_MODE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            <span>Tarifeyi Kaydet</span>
          </Button>
        </div>
      </form>
    </section>
  );
}
