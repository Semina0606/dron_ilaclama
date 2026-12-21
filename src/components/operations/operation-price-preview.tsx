"use client";

import { useMemo } from "react";
import { AlertCircle, Calculator, Sparkles } from "lucide-react";
import { MoneyText } from "@/components/shared/money-text";
import { Badge } from "@/components/ui/badge";
import {
  calculateOperationPrice,
  PricingError,
  resolveEffectiveRates,
  VAT_MODE_LABELS,
  type CustomerOverrideCandidate,
  type GeneralPricingConfig,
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
  /** Mevcut operasyon duzenlenirken snapshot oranlarini kullanmak icin */
  fixedRates?: {
    hourlyRate: string;
    decareRate: string;
    vatRate: string;
    vatMode: "INCLUDED" | "EXCLUDED";
    priceSource: "GENERAL" | "CUSTOMER_OVERRIDE" | "QUOTE_SNAPSHOT";
  } | null;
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
  fixedRates,
}: OperationPricePreviewProps) {
  const preview = useMemo(() => {
    try {
      const rates = fixedRates ?? resolveEffectiveRates(
        generalPricing,
        customerOverrides,
        targetDate || "2099-01-01",
      );

      const calc = calculateOperationPrice({
        pricingModel,
        sprayedDecare: sprayedDecare || "0",
        durationHours: durationHours || "0",
        travelHours: travelHours || "0",
        billableTravel,
        hourlyRate: rates.hourlyRate,
        decareRate: rates.decareRate,
        vatRate: rates.vatRate,
        vatMode: rates.vatMode,
        extraFee: extraFee || "0",
        discount: discount || "0",
      });

      return { ok: true as const, calc, rates };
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
  ]);

  if (!preview.ok) {
    return (
      <div
        role="status"
        className="flex items-start gap-2 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs text-[var(--text-muted)]"
      >
        <AlertCircle className="mt-0.5 size-4 shrink-0 text-[var(--accent-ink)]" aria-hidden="true" />
        <span>{preview.message}</span>
      </div>
    );
  }

  const { calc, rates } = preview;
  const sourceLabel =
    rates.priceSource === "CUSTOMER_OVERRIDE"
      ? "Müşteri Özel Fiyatı"
      : rates.priceSource === "QUOTE_SNAPSHOT"
        ? "Teklif Fiyatı"
        : "Genel Tarife";

  return (
    <div className="space-y-2.5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-2)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          <Calculator className="size-3.5" aria-hidden="true" />
          Canlı Tutar Önizlemesi
        </span>
        <Badge
          variant={rates.priceSource === "CUSTOMER_OVERRIDE" ? "default" : "secondary"}
          className="gap-1 text-xs"
        >
          {rates.priceSource === "CUSTOMER_OVERRIDE" ? (
            <Sparkles className="size-3" aria-hidden="true" />
          ) : null}
          {sourceLabel}
        </Badge>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs text-[var(--text-muted)]">
        <div>
          Dönüm Birim:{" "}
          <MoneyText amount={rates.decareRate} size="sm" className="text-xs" />
        </div>
        <div className="text-right">
          Saat Birim:{" "}
          <MoneyText amount={rates.hourlyRate} size="sm" className="text-xs" />
        </div>
      </div>

      <div className="divide-y divide-[var(--border)] border-t border-[var(--border)] pt-2 text-xs">
        {calc.lines.map((line) => (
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
          <MoneyText amount={calc.subtotal} size="sm" align="right" className="text-xs" />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[var(--text-muted)]">
            KDV (%{calc.vatRate} · {VAT_MODE_LABELS[calc.vatMode]})
          </span>
          <MoneyText amount={calc.vatAmount} size="sm" align="right" className="text-xs" />
        </div>
        <div className="flex items-center justify-between pt-1.5 text-sm font-bold text-[var(--text)]">
          <span>Genel Toplam</span>
          <MoneyText amount={calc.totalAmount} size="lg" align="right" tone="positive" />
        </div>
      </div>
    </div>
  );
}
