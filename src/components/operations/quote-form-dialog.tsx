"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { OperationPricePreview } from "@/components/operations/operation-price-preview";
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
import { getIstanbulTodayString } from "@/lib/date";
import { PRICING_MODEL_LABELS, type PricingModelValue } from "@/lib/pricing";
import { createQuoteAction } from "@/server/actions/quote.actions";
import type { OperationCustomerOption } from "@/server/services/operation-query.service";
import type { PricingSettingsDTO } from "@/server/services/pricing.service";

const SELECT_CLASS =
  "flex min-h-11 w-full rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]";

function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + days));
  return dt.toISOString().slice(0, 10);
}

export interface QuoteFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: OperationCustomerOption[];
  pricingSettings: PricingSettingsDTO;
  onSaved: () => void;
}

export function QuoteFormDialog(props: QuoteFormDialogProps) {
  if (!props.open) return null;
  return <QuoteFormDialogInner {...props} />;
}

function QuoteFormDialogInner({
  open,
  onOpenChange,
  customers,
  pricingSettings,
  onSaved,
}: QuoteFormDialogProps) {
  const todayIso = getIstanbulTodayString();
  const [mode, setMode] = useState<"customer" | "lead">("customer");
  const [customerId, setCustomerId] = useState("");
  const [fieldId, setFieldId] = useState("");
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [pricingModel, setPricingModel] =
    useState<PricingModelValue>("PER_DECARE");
  const [estimatedDecare, setEstimatedDecare] = useState("25.00");
  const [estimatedDurationHours, setEstimatedDurationHours] = useState("1.00");
  const [estimatedTravelHours, setEstimatedTravelHours] = useState("");
  const [billableTravel, setBillableTravel] = useState(false);
  const [extraFee, setExtraFee] = useState("");
  const [extraFeeNote, setExtraFeeNote] = useState("");
  const [discount, setDiscount] = useState("");
  const [validUntil, setValidUntil] = useState(() => addDaysIso(todayIso, 15));
  const [notes, setNotes] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedCustomer =
    mode === "customer"
      ? (customers.find((c) => c.id === customerId) ?? null)
      : null;

  function handleFieldChange(nextFieldId: string) {
    setFieldId(nextFieldId);
    const f = selectedCustomer?.fields.find((item) => item.id === nextFieldId);
    if (f) setEstimatedDecare(f.areaDecare);
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const res = await createQuoteAction({
        customerId: mode === "customer" ? customerId || null : null,
        fieldId: mode === "customer" ? fieldId || null : null,
        leadName: mode === "lead" ? leadName : "",
        leadPhone: mode === "lead" ? leadPhone : "",
        pricingModel,
        estimatedDecare: estimatedDecare.trim() || "0",
        estimatedDurationHours: estimatedDurationHours.trim() || "0",
        estimatedTravelHours: estimatedTravelHours.trim() || null,
        billableTravel,
        extraFee: extraFee.trim() || null,
        extraFeeNote,
        discount: discount.trim() || null,
        validUntil,
        notes,
      });

      if (!res.ok) {
        setFormError(res.error.message);
        setFieldErrors(res.error.fieldErrors ?? {});
        toast.error(res.error.message);
        return;
      }

      toast.success("Teklif taslağı oluşturuldu.");
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Yeni Fiyat Teklifi</DialogTitle>
          <DialogDescription>
            Kayıtlı müşteri veya potansiyel müşteri için fiyat motoruyla teklif
            oluşturun. Kabul edildiğinde aynı fiyatla operasyona dönüştürülür.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-[var(--radius-input)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-ink)]"
            >
              {formError}
            </div>
          ) : null}

          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === "customer" ? "default" : "outline"}
              onClick={() => setMode("customer")}
            >
              Kayıtlı Müşteri
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "lead" ? "default" : "outline"}
              onClick={() => setMode("lead")}
            >
              Potansiyel Müşteri
            </Button>
          </div>

          {mode === "customer" ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="q-customer" className="text-xs font-semibold">
                  Müşteri *
                </label>
                <select
                  id="q-customer"
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setFieldId("");
                  }}
                  className={SELECT_CLASS}
                >
                  <option value="">Müşteri seçin...</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.region})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="q-field" className="text-xs font-semibold">
                  Tarla (İsteğe Bağlı)
                </label>
                <select
                  id="q-field"
                  value={fieldId}
                  onChange={(e) => handleFieldChange(e.target.value)}
                  disabled={!selectedCustomer}
                  className={SELECT_CLASS}
                >
                  <option value="">Tarla seçin...</option>
                  {selectedCustomer?.fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {f.areaDecare} dönüm
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="q-lead-name" className="text-xs font-semibold">
                  Potansiyel Müşteri Adı *
                </label>
                <Input
                  id="q-lead-name"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder="Ad Soyad / Çiftlik Adı"
                  aria-invalid={Boolean(fieldErrors.leadName)}
                />
                {fieldErrors.leadName?.[0] ? (
                  <p className="text-xs text-[var(--danger-ink)]">
                    {fieldErrors.leadName[0]}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1">
                <label htmlFor="q-lead-phone" className="text-xs font-semibold">
                  Telefon (Opsiyonel)
                </label>
                <Input
                  id="q-lead-phone"
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  placeholder="0 5xx xxx xx xx"
                  aria-invalid={Boolean(fieldErrors.leadPhone)}
                />
                {fieldErrors.leadPhone?.[0] ? (
                  <p className="text-xs text-[var(--danger-ink)]">
                    {fieldErrors.leadPhone[0]}
                  </p>
                ) : null}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="q-model" className="text-xs font-semibold">
                Fiyatlandırma Modeli *
              </label>
              <select
                id="q-model"
                value={pricingModel}
                onChange={(e) =>
                  setPricingModel(e.target.value as PricingModelValue)
                }
                className={SELECT_CLASS}
              >
                {Object.entries(PRICING_MODEL_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="q-valid" className="text-xs font-semibold">
                Geçerlilik Tarihi *
              </label>
              <Input
                id="q-valid"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="q-decare" className="text-xs font-semibold">
                Tahmini Dönüm
              </label>
              <Input
                id="q-decare"
                value={estimatedDecare}
                onChange={(e) => setEstimatedDecare(e.target.value)}
                inputMode="decimal"
                aria-invalid={Boolean(fieldErrors.estimatedDecare)}
              />
              {fieldErrors.estimatedDecare?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.estimatedDecare[0]}
                </p>
              ) : null}
            </div>
            <div className="space-y-1">
              <label htmlFor="q-hours" className="text-xs font-semibold">
                Tahmini Süre (Saat)
              </label>
              <Input
                id="q-hours"
                value={estimatedDurationHours}
                onChange={(e) => setEstimatedDurationHours(e.target.value)}
                inputMode="decimal"
                aria-invalid={Boolean(fieldErrors.estimatedDurationHours)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="q-travel" className="text-xs font-semibold">
                Yol Süresi (Saat)
              </label>
              <Input
                id="q-travel"
                value={estimatedTravelHours}
                onChange={(e) => setEstimatedTravelHours(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
              />
              <label className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <input
                  type="checkbox"
                  checked={billableTravel}
                  onChange={(e) => setBillableTravel(e.target.checked)}
                  className="size-4 accent-[var(--primary)]"
                />
                Yol süresi fiyata dahil
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="q-extra" className="text-xs font-semibold">
                Ekstra Ücret (₺)
              </label>
              <Input
                id="q-extra"
                value={extraFee}
                onChange={(e) => setExtraFee(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="q-extra-note" className="text-xs font-semibold">
                Ekstra Açıklaması
              </label>
              <Input
                id="q-extra-note"
                value={extraFeeNote}
                onChange={(e) => setExtraFeeNote(e.target.value)}
                placeholder="Açıklama"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="q-discount" className="text-xs font-semibold">
                İndirim (₺)
              </label>
              <Input
                id="q-discount"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
              />
            </div>
          </div>

          <OperationPricePreview
            generalPricing={pricingSettings}
            customerOverrides={selectedCustomer?.priceOverrides ?? []}
            targetDate={todayIso}
            pricingModel={pricingModel}
            sprayedDecare={estimatedDecare}
            durationHours={estimatedDurationHours}
            travelHours={estimatedTravelHours}
            billableTravel={billableTravel}
            extraFee={extraFee}
            discount={discount}
          />

          <div className="space-y-1">
            <label htmlFor="q-notes" className="text-xs font-semibold">
              Teklif Notu
            </label>
            <Textarea
              id="q-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Teklif koşulları veya notlar..."
            />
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
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Teklifi Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
