"use client";

import { useMemo } from "react";
import { AlertCircle, Calculator, RotateCcw, Sparkles } from "lucide-react";
import { MoneyText } from "@/components/shared/money-text";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  calculateOperationPrice,
  PricingError,
  resolveEffectiveRates,
  VAT_MODE_LABELS,
  type CustomerOverrideCandidate,
  type GeneralPricingConfig,
  type PriceSourceValue,
  type PricingModelValue,
} from "@/lib/pricing";

export interface OperationPricePreviewProps {
  generalPricing: GeneralPricingConfig;
  customerOverrides: readonly CustomerOverrideCandidate[];
  targetDate: string;
  pricingModel: PricingModelValue;
  sprayedDecare: string;
  durationHours: string;
  travelHours: string;
  billableTravel: boolean;
  extraFee: string;
  discount: string;
  decareRateOverride?: string;
  hourlyRateOverride?: string;
  totalAmountOverride?: string;
  onTotalAmountOverrideChange?: (value: string) => void;
  totalAmountError?: string;
  /** Mevcut operasyon duzenlenirken snapshot oranlarini kullanmak icin */
  fixedRates?: {
    hourlyRate: string;
    decareRate: string;
    vatRate: string;
    vatMode: "INCLUDED" | "EXCLUDED";
    priceSource: PriceSourceValue;
  } | null;
}

function sanitizeDraftDecimal(raw: string | undefined): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "";
  return trimmed.replace(/[.,]$/, "");
}

export function OperationPricePreview({
  generalPricing,
  customerOverrides,
  targetDate,
  pricingModel,
  sprayedDecare,
  durationHours,
  travelHours,
  billableTravel,
  extraFee,
  discount,
  decareRateOverride,
  hourlyRateOverride,
  totalAmountOverride,
  onTotalAmountOverrideChange,
  totalAmountError,
  fixedRates,
}: OperationPricePreviewProps) {
  const preview = useMemo(() => {
    try {
      const baseRates =
        fixedRates ??
        resolveEffectiveRates(
          generalPricing,
          customerOverrides,
          targetDate || "2099-01-01",
        );

      const trimmedDecareOverride = sanitizeDraftDecimal(decareRateOverride);
      const trimmedHourlyOverride = sanitizeDraftDecimal(hourlyRateOverride);
      const trimmedTotalOverride = sanitizeDraftDecimal(totalAmountOverride);

      const hasManualTotal = trimmedTotalOverride.length > 0;
      const hasCustomRate =
        trimmedDecareOverride.length > 0 || trimmedHourlyOverride.length > 0;

      const effectiveSource: PriceSourceValue = hasManualTotal
        ? "MANUAL_TOTAL"
        : hasCustomRate
          ? "CUSTOM"
          : baseRates.priceSource === "MANUAL_TOTAL"
            ? "GENERAL"
            : baseRates.priceSource;

      const rates = {
        ...baseRates,
        decareRate: trimmedDecareOverride || baseRates.decareRate,
        hourlyRate: trimmedHourlyOverride || baseRates.hourlyRate,
        priceSource: effectiveSource,
      };

      const autoCalc = calculateOperationPrice({
        pricingModel,
        sprayedDecare: sanitizeDraftDecimal(sprayedDecare) || "0",
        durationHours: sanitizeDraftDecimal(durationHours) || "0",
        travelHours: sanitizeDraftDecimal(travelHours) || "0",
        billableTravel,
        hourlyRate: rates.hourlyRate,
        decareRate: rates.decareRate,
        vatRate: rates.vatRate,
        vatMode: rates.vatMode,
        extraFee: sanitizeDraftDecimal(extraFee) || "0",
        discount: sanitizeDraftDecimal(discount) || "0",
      });

      const calc = hasManualTotal
        ? calculateOperationPrice({
            pricingModel,
            sprayedDecare: sanitizeDraftDecimal(sprayedDecare) || "0",
            durationHours: sanitizeDraftDecimal(durationHours) || "0",
            travelHours: sanitizeDraftDecimal(travelHours) || "0",
            billableTravel,
            hourlyRate: rates.hourlyRate,
            decareRate: rates.decareRate,
            vatRate: rates.vatRate,
            vatMode: rates.vatMode,
            extraFee: sanitizeDraftDecimal(extraFee) || "0",
            discount: sanitizeDraftDecimal(discount) || "0",
            totalAmountOverride: trimmedTotalOverride,
          })
        : autoCalc;

      return {
        ok: true as const,
        calc,
        autoTotalAmount: autoCalc.totalAmount,
        rates,
      };
    } catch (err) {
      return {
        ok: false as const,
        message:
          err instanceof PricingError
            ? err.message
            : "Tutar önizlemesi için geçerli değerler girin.",
      };
    }
  }, [
    fixedRates,
    generalPricing,
    customerOverrides,
    targetDate,
    pricingModel,
    sprayedDecare,
    durationHours,
    travelHours,
    billableTravel,
    extraFee,
    discount,
    decareRateOverride,
    hourlyRateOverride,
    totalAmountOverride,
  ]);

  const hasManualTotalInput = Boolean(totalAmountOverride?.trim());

  const sourceLabel = !preview.ok
    ? "Özel Tutar"
    : preview.rates.priceSource === "MANUAL_TOTAL"
      ? "Elle Belirlenen Toplam"
      : preview.rates.priceSource === "CUSTOM"
        ? "Özel Ücret"
        : preview.rates.priceSource === "CUSTOMER_OVERRIDE"
          ? "Müşteri Özel Fiyatı"
          : preview.rates.priceSource === "QUOTE_SNAPSHOT"
            ? "Teklif Fiyatı"
            : "Genel Tarife";

  const isHighlightedBadge =
    preview.ok &&
    (preview.rates.priceSource === "CUSTOMER_OVERRIDE" ||
      preview.rates.priceSource === "CUSTOM" ||
      preview.rates.priceSource === "MANUAL_TOTAL");

  return (
    <div className="space-y-2.5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-2)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <Calculator className="size-3.5" aria-hidden="true" />
          Canlı Tutar Önizlemesi
        </span>
        <Badge
          variant={isHighlightedBadge ? "default" : "secondary"}
          className="gap-1 text-xs"
        >
          {isHighlightedBadge ? (
            <Sparkles className="size-3" aria-hidden="true" />
          ) : null}
          {sourceLabel}
        </Badge>
      </div>

      {preview.ok ? (
        <>
          <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-muted)]">
            <div>
              Dönüm Birim:{" "}
              <MoneyText amount={preview.rates.decareRate} size="sm" className="text-xs" />
            </div>
            <div className="text-right">
              Saat Birim:{" "}
              <MoneyText amount={preview.rates.hourlyRate} size="sm" className="text-xs" />
            </div>
          </div>

          <div className="divide-y divide-[var(--border)] border-t border-[var(--border)] pt-2 text-xs">
            {preview.calc.lines.map((line) => (
              <div
                key={line.code}
                className="flex items-center justify-between gap-2 py-1.5"
              >
                <span className="text-[var(--text-muted)]">
                  {line.label}{" "}
                  <span className="tabular-nums">
                    ({line.quantity} {line.unit})
                  </span>
                </span>
                <MoneyText
                  amount={line.amount}
                  size="sm"
                  align="right"
                  tone={line.code === "DISCOUNT" ? "negative" : "default"}
                  className="text-xs"
                />
              </div>
            ))}
          </div>

          <div className="space-y-1 border-t border-[var(--border)] pt-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">Ara Toplam (KDV Hariç)</span>
              <MoneyText amount={preview.calc.subtotal} size="sm" align="right" className="text-xs" />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--text-muted)]">
                KDV (%{preview.calc.vatRate} · {VAT_MODE_LABELS[preview.calc.vatMode]})
              </span>
              <MoneyText amount={preview.calc.vatAmount} size="sm" align="right" className="text-xs" />
            </div>
          </div>
        </>
      ) : (
        <div
          role="status"
          className="flex items-start gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--text-muted)]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
          <span>{preview.message}</span>
        </div>
      )}

      <div className="border-t border-[var(--border)] pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <label
              htmlFor="op-manual-total"
              className="text-sm font-bold text-[var(--text)]"
            >
              Genel Toplam
            </label>
            {onTotalAmountOverrideChange ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                {hasManualTotalInput
                  ? "Elle belirlenen tutar uygulanıyor"
                  : "İsterseniz sağdaki kutudan elle değiştirebilirsiniz"}
              </p>
            ) : null}
          </div>

          {onTotalAmountOverrideChange ? (
            <div className="flex items-center gap-2">
              {hasManualTotalInput ? (
                <button
                  type="button"
                  onClick={() => onTotalAmountOverrideChange("")}
                  className="inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-input)] px-2.5 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
                  title="Otomatik hesaplanan toplama dön"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Otomatiğe Dön</span>
                </button>
              ) : null}
              <div className="relative w-40 sm:w-44">
                <Input
                  id="op-manual-total"
                  inputMode="decimal"
                  value={totalAmountOverride ?? ""}
                  onChange={(e) => onTotalAmountOverrideChange(e.target.value)}
                  placeholder={preview.ok ? preview.autoTotalAmount : "0.00"}
                  aria-invalid={Boolean(totalAmountError)}
                  className="pr-8 text-right text-base font-bold tabular-nums text-[var(--primary-ink)]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-bold text-[var(--text-muted)]"
                >
                  ₺
                </span>
              </div>
            </div>
          ) : preview.ok ? (
            <MoneyText
              amount={preview.calc.totalAmount}
              size="lg"
              align="right"
              tone="positive"
            />
          ) : null}
        </div>
        {totalAmountError ? (
          <p className="mt-1 text-right text-xs text-[var(--danger-ink)]">
            {totalAmountError}
          </p>
        ) : null}
      </div>
    </div>
  );
}
