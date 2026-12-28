"use client";

import { useState, useTransition, type FormEvent } from "react";
import { AlertTriangle, CalendarCheck2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  OperationFleetWeatherSection,
  type ChemicalUsageRow,
} from "@/components/operations/operation-fleet-weather-section";
import { OperationPricePreview } from "@/components/operations/operation-price-preview";
import {
  OperationQuickFieldBox,
  type QuickCreatedField,
} from "@/components/operations/operation-quick-field-box";
import {
  CHEMICAL_SUPPLIER_LABELS,
  DUE_TYPE_LABELS,
} from "@/components/operations/operation-status-helpers";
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
import { formatDateTR, getIstanbulTodayString } from "@/lib/date";
import { PRICING_MODEL_LABELS, type PricingModelValue } from "@/lib/pricing";
import {
  createOperationAction,
  updateOperationAdminAction,
} from "@/server/actions/operation.actions";
import type {
  ApprovedAppointmentOption,
  OperationCustomerOption,
  OperationOperatorOption,
} from "@/server/services/operation-query.service";
import type {
  ChemicalSupplierValue,
  OperationDTO,
  PaymentDueTypeValue,
} from "@/server/services/operation-types";
import type { PricingSettingsDTO } from "@/server/services/pricing.service";

const SELECT_CLASS =
  "flex min-h-11 w-full rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)] disabled:opacity-60";

export interface OperationFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingOperation?: OperationDTO | null;
  initialAppointmentId?: string | null;
  customers: OperationCustomerOption[];
  operators: OperationOperatorOption[];
  drones?: Array<{ id: string; name: string; model: string; serialNo: string }>;
  chemicalStocks?: Array<{
    id: string;
    name: string;
    unitLabel: string;
    currentQuantity: string;
  }>;
  approvedAppointments: ApprovedAppointmentOption[];
  pricingSettings: PricingSettingsDTO;
  onSaved: () => void;
}

export function OperationFormDialog(props: OperationFormDialogProps) {
  if (!props.open) return null;
  return <OperationFormDialogInner {...props} />;
}

function OperationFormDialogInner({
  open,
  onOpenChange,
  editingOperation,
  initialAppointmentId,
  customers,
  operators,
  drones = [],
  chemicalStocks = [],
  approvedAppointments,
  pricingSettings,
  onSaved,
}: OperationFormDialogProps) {
  const [customerList, setCustomerList] =
    useState<OperationCustomerOption[]>(customers);
  const [showQuickField, setShowQuickField] = useState(false);

  const prefillAppt =
    !editingOperation && initialAppointmentId
      ? (approvedAppointments.find((a) => a.id === initialAppointmentId) ?? null)
      : null;

  const [appointmentId, setAppointmentId] = useState(
    editingOperation?.appointmentId ?? prefillAppt?.id ?? "",
  );
  const [customerId, setCustomerId] = useState(
    editingOperation?.customerId ?? prefillAppt?.customerId ?? "",
  );
  const [fieldId, setFieldId] = useState(
    editingOperation?.fieldId ?? prefillAppt?.fieldId ?? "",
  );
  const [operatorId, setOperatorId] = useState(
    editingOperation?.operatorId ?? operators[0]?.id ?? "",
  );
  const [droneId, setDroneId] = useState(editingOperation?.droneId ?? "");
  const [weatherWindKmh, setWeatherWindKmh] = useState(
    editingOperation?.weatherWindKmh ?? "",
  );
  const [weatherTempC, setWeatherTempC] = useState(
    editingOperation?.weatherTempC ?? "",
  );
  const [chemicalUsages, setChemicalUsages] = useState<ChemicalUsageRow[]>([]);
  const [operationDate, setOperationDate] = useState(
    editingOperation?.operationDate ??
      prefillAppt?.date ??
      getIstanbulTodayString(),
  );
  const [pricingModel, setPricingModel] = useState<PricingModelValue>(
    editingOperation?.pricingModel ?? "PER_DECARE",
  );
  const [sprayedDecare, setSprayedDecare] = useState(
    editingOperation?.sprayedDecare ?? prefillAppt?.estimatedDecare ?? "",
  );
  const [durationHours, setDurationHours] = useState(
    editingOperation?.durationHours ?? "1.00",
  );
  const [travelHours, setTravelHours] = useState(
    editingOperation?.travelHours ?? "",
  );
  const [billableTravel, setBillableTravel] = useState(
    editingOperation?.pricing?.billableTravel ?? false,
  );
  const [extraFee, setExtraFee] = useState(
    editingOperation?.pricing?.extraFee &&
      editingOperation.pricing.extraFee !== "0.00"
      ? editingOperation.pricing.extraFee
      : "",
  );
  const [extraFeeNote, setExtraFeeNote] = useState(
    editingOperation?.pricing?.extraFeeNote ?? "",
  );
  const [discount, setDiscount] = useState(
    editingOperation?.pricing?.discount &&
      editingOperation.pricing.discount !== "0.00"
      ? editingOperation.pricing.discount
      : "",
  );
  const [decareRateOverride, setDecareRateOverride] = useState(
    editingOperation?.pricing?.decareRateSnapshot ?? "",
  );
  const [hourlyRateOverride, setHourlyRateOverride] = useState(
    editingOperation?.pricing?.hourlyRateSnapshot ?? "",
  );
  const [totalAmountOverride, setTotalAmountOverride] = useState(
    editingOperation?.pricing?.priceSource === "MANUAL_TOTAL"
      ? editingOperation.pricing.totalAmount
      : "",
  );
  const [dueType, setDueType] = useState<PaymentDueTypeValue>(
    editingOperation?.dueType ?? "ON_DELIVERY",
  );
  const [paymentDueDate, setPaymentDueDate] = useState(
    editingOperation?.paymentDueDate ?? "",
  );
  const [chemicalSuppliedBy, setChemicalSuppliedBy] =
    useState<ChemicalSupplierValue>(
      editingOperation?.chemicalSuppliedBy ?? "BUSINESS",
    );
  const [notes, setNotes] = useState(
    editingOperation?.notes ?? prefillAppt?.preferredNote ?? "",
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedCustomer =
    customerList.find((c) => c.id === customerId) ?? null;
  const selectedField =
    selectedCustomer?.fields.find((f) => f.id === fieldId) ?? null;

  function applyAppointment(nextApptId: string) {
    setAppointmentId(nextApptId);
    const appt = approvedAppointments.find((a) => a.id === nextApptId);
    if (!appt) return;
    setCustomerId(appt.customerId);
    const cust = customerList.find((c) => c.id === appt.customerId);
    const nextField = appt.fieldId || cust?.fields[0]?.id || "";
    setFieldId(nextField);
    setShowQuickField(Boolean(cust && cust.fields.length === 0));
    setOperationDate(appt.date);
    setSprayedDecare(appt.estimatedDecare);
    if (appt.preferredNote) setNotes(appt.preferredNote);
  }

  function handleCustomerChange(nextCustomerId: string) {
    setCustomerId(nextCustomerId);
    const cust = customerList.find((c) => c.id === nextCustomerId);
    if (!cust) {
      setFieldId("");
      setShowQuickField(false);
      return;
    }
    if (cust.fields.length === 1) {
      const onlyField = cust.fields[0]!;
      setFieldId(onlyField.id);
      setSprayedDecare(onlyField.areaDecare);
      setShowQuickField(false);
    } else if (cust.fields.length === 0) {
      setFieldId("");
      setShowQuickField(true);
    } else {
      setFieldId("");
      setShowQuickField(false);
    }
  }

  function handleQuickFieldCreated(created: QuickCreatedField) {
    setCustomerList((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? {
              ...c,
              fields: [
                ...c.fields,
                {
                  id: created.id,
                  name: created.name,
                  areaDecare: created.areaDecare,
                  cropType: created.cropType,
                  sensitiveNeighborNote: null,
                  preHarvestAlert: null,
                },
              ],
            }
          : c,
      ),
    );
    setFieldId(created.id);
    setSprayedDecare(created.areaDecare);
    setShowQuickField(false);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.fieldId;
      return next;
    });
  }

  function handleFieldChange(nextFieldId: string) {
    setFieldId(nextFieldId);
    const field = selectedCustomer?.fields.find((f) => f.id === nextFieldId);
    if (field) {
      setSprayedDecare(field.areaDecare);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = editingOperation
        ? await updateOperationAdminAction({
            id: editingOperation.id,
            operatorId,
            droneId: droneId || null,
            operationDate,
            durationHours,
            travelHours: travelHours.trim() || null,
            billableTravel,
            sprayedDecare,
            pricingModel,
            decareRateOverride: decareRateOverride.trim() || null,
            hourlyRateOverride: hourlyRateOverride.trim() || null,
            extraFee: extraFee.trim() || null,
            extraFeeNote,
            discount: discount.trim() || null,
            totalAmountOverride: totalAmountOverride.trim() || null,
            dueType,
            paymentDueDate: dueType === "FIXED" ? paymentDueDate : null,
            chemicalSuppliedBy,
            weatherWindKmh: weatherWindKmh.trim() || null,
            weatherTempC: weatherTempC.trim() || null,
            notes,
          })
        : await createOperationAction({
            customerId,
            fieldId,
            appointmentId: appointmentId || null,
            operatorId,
            droneId: droneId || null,
            operationDate,
            durationHours,
            travelHours: travelHours.trim() || null,
            billableTravel,
            sprayedDecare,
            pricingModel,
            decareRateOverride: decareRateOverride.trim() || null,
            hourlyRateOverride: hourlyRateOverride.trim() || null,
            extraFee: extraFee.trim() || null,
            extraFeeNote,
            discount: discount.trim() || null,
            totalAmountOverride: totalAmountOverride.trim() || null,
            dueType,
            paymentDueDate: dueType === "FIXED" ? paymentDueDate : null,
            chemicalSuppliedBy,
            weatherWindKmh: weatherWindKmh.trim() || null,
            weatherTempC: weatherTempC.trim() || null,
            chemicalUsages: chemicalUsages.filter(
              (r) => r.chemicalStockId && r.quantity.trim() !== "",
            ),
            notes,
          });

      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        toast.error(result.error.message);
        return;
      }

      toast.success(
        editingOperation ? "Operasyon güncellendi." : "Operasyon oluşturuldu.",
      );
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingOperation ? "Operasyonu Düzenle" : "Yeni İlaçlama Operasyonu"}
          </DialogTitle>
          <DialogDescription>
            Tutar sunucuda güncel tarife (veya müşteri özel fiyatı) üzerinden
            hesaplanır ve snapshot olarak sabitlenir.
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

          {!editingOperation && approvedAppointments.length > 0 ? (
            <div className="space-y-1 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface-2)] p-3">
              <label
                htmlFor="op-appt"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-ink)]"
              >
                <CalendarCheck2 className="size-3.5" aria-hidden="true" />
                Onaylı Randevudan Tek Tıkla Doldur (İsteğe Bağlı)
              </label>
              <select
                id="op-appt"
                value={appointmentId}
                onChange={(e) => applyAppointment(e.target.value)}
                className={SELECT_CLASS}
              >
                <option value="">Randevusuz doğrudan operasyon</option>
                {approvedAppointments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatDateTR(a.date)} · {a.customerName}
                    {a.fieldName ? ` (${a.fieldName})` : ""} · {a.estimatedDecare} dönüm
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="op-customer" className="text-xs font-semibold">
                Müşteri *
              </label>
              <select
                id="op-customer"
                value={customerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                disabled={Boolean(editingOperation)}
                className={SELECT_CLASS}
                aria-invalid={Boolean(fieldErrors.customerId)}
              >
                <option value="">
                  {customerList.length === 0
                    ? "Henüz kayıtlı müşteriniz yok"
                    : "Müşteri seçin..."}
                </option>
                {customerList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                    {c.region ? ` (${c.region})` : ""} · {c.fields.length} tarla
                  </option>
                ))}
              </select>
              {fieldErrors.customerId?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.customerId[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="op-field" className="text-xs font-semibold">
                  Tarla *
                </label>
                {!editingOperation && selectedCustomer ? (
                  <button
                    type="button"
                    onClick={() => setShowQuickField((prev) => !prev)}
                    className="text-xs font-semibold text-[var(--primary)] hover:underline"
                  >
                    {showQuickField && selectedCustomer.fields.length > 0
                      ? "Formu kapat"
                      : "+ Yeni Tarla Ekle"}
                  </button>
                ) : null}
              </div>
              <select
                id="op-field"
                value={fieldId}
                onChange={(e) => handleFieldChange(e.target.value)}
                disabled={
                  Boolean(editingOperation) ||
                  !selectedCustomer ||
                  selectedCustomer.fields.length === 0
                }
                className={SELECT_CLASS}
                aria-invalid={Boolean(fieldErrors.fieldId)}
              >
                <option value="">
                  {!selectedCustomer
                    ? "Önce müşteri seçin..."
                    : selectedCustomer.fields.length === 0
                      ? "Kayıtlı tarla yok — aşağıdan ekleyin"
                      : `Tarla seçin (${selectedCustomer.fields.length} tarla)...`}
                </option>
                {selectedCustomer?.fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {f.areaDecare} dönüm ({f.cropType})
                  </option>
                ))}
              </select>
              {fieldErrors.fieldId?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.fieldId[0]}
                </p>
              ) : null}
            </div>
          </div>

          {!editingOperation &&
          selectedCustomer &&
          (showQuickField || selectedCustomer.fields.length === 0) ? (
            <OperationQuickFieldBox
              customerId={selectedCustomer.id}
              customerName={selectedCustomer.fullName}
              canClose={selectedCustomer.fields.length > 0}
              onClose={() => setShowQuickField(false)}
              onCreated={handleQuickFieldCreated}
            />
          ) : null}

          {selectedField?.sensitiveNeighborNote ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-ink)]"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>Hassas Komşu Uyarısı: {selectedField.sensitiveNeighborNote}</span>
            </div>
          ) : null}

          {selectedField?.preHarvestAlert ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-[12px] bg-[var(--info-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--info-ink)]"
            >
              <CalendarCheck2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Hasat Öncesi Bekleme Bilgisi: {selectedField.preHarvestAlert.productName}{" "}
                ({formatDateTR(selectedField.preHarvestAlert.sprayedDate)}) için{" "}
                {selectedField.preHarvestAlert.remainingDays} gün bekleme süresi
                kaldı ({formatDateTR(selectedField.preHarvestAlert.safeAfterDate)}).
                Bilgilendirme amaçlıdır, kaydı engellemez.
              </span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="op-operator" className="text-xs font-semibold">
                Operatör *
              </label>
              <select
                id="op-operator"
                value={operatorId}
                onChange={(e) => setOperatorId(e.target.value)}
                className={SELECT_CLASS}
              >
                {operators.map((op) => (
                  <option key={op.id} value={op.id}>
                    {op.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="op-date" className="text-xs font-semibold">
                Operasyon Tarihi *
              </label>
              <Input
                id="op-date"
                type="date"
                value={operationDate}
                onChange={(e) => setOperationDate(e.target.value)}
                aria-invalid={Boolean(fieldErrors.operationDate)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="op-model" className="text-xs font-semibold">
                Fiyatlandırma Modeli *
              </label>
              <select
                id="op-model"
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
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="op-decare" className="text-xs font-semibold">
                İlaçlanan Dönüm *
              </label>
              <Input
                id="op-decare"
                value={sprayedDecare}
                onChange={(e) => setSprayedDecare(e.target.value)}
                inputMode="decimal"
                placeholder="45.00"
                aria-invalid={Boolean(fieldErrors.sprayedDecare)}
              />
              {fieldErrors.sprayedDecare?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.sprayedDecare[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <label htmlFor="op-hours" className="text-xs font-semibold">
                Uçuş / Çalışma (Saat) *
              </label>
              <Input
                id="op-hours"
                value={durationHours}
                onChange={(e) => setDurationHours(e.target.value)}
                inputMode="decimal"
                placeholder="2.00"
                aria-invalid={Boolean(fieldErrors.durationHours)}
              />
              {fieldErrors.durationHours?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.durationHours[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <label htmlFor="op-travel" className="text-xs font-semibold">
                Yol / Hazırlık (Saat)
              </label>
              <Input
                id="op-travel"
                value={travelHours}
                onChange={(e) => setTravelHours(e.target.value)}
                inputMode="decimal"
                placeholder="0.50"
              />
              <label className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <input
                  type="checkbox"
                  checked={billableTravel}
                  onChange={(e) => setBillableTravel(e.target.checked)}
                  className="size-4 accent-[var(--primary)]"
                />
                Yol süresi saatlik fiyata dahil
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="op-extra" className="text-xs font-semibold">
                Ekstra Ücret (₺)
              </label>
              <Input
                id="op-extra"
                value={extraFee}
                onChange={(e) => setExtraFee(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="op-extra-note" className="text-xs font-semibold">
                Ekstra Açıklaması
              </label>
              <Input
                id="op-extra-note"
                value={extraFeeNote}
                onChange={(e) => setExtraFeeNote(e.target.value)}
                placeholder="Gece uçuşu, uzak tarla vb."
                aria-invalid={Boolean(fieldErrors.extraFeeNote)}
              />
              {fieldErrors.extraFeeNote?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.extraFeeNote[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1">
              <label htmlFor="op-discount" className="text-xs font-semibold">
                İndirim (₺)
              </label>
              <Input
                id="op-discount"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="op-custom-decare-rate" className="text-xs font-semibold">
                Dönüm Ücreti (₺){" "}
                <span className="font-normal text-[var(--text-muted)]">
                  (isteğe bağlı özel)
                </span>
              </label>
              <Input
                id="op-custom-decare-rate"
                inputMode="decimal"
                placeholder={`Varsayılan: ${pricingSettings.decareRate} ₺`}
                value={decareRateOverride}
                onChange={(e) => setDecareRateOverride(e.target.value)}
                aria-invalid={Boolean(fieldErrors.decareRateOverride)}
              />
              {fieldErrors.decareRateOverride?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.decareRateOverride[0]}
                </p>
              ) : null}
            </div>
            <div className="space-y-1">
              <label htmlFor="op-custom-hourly-rate" className="text-xs font-semibold">
                Saatlik Ücret (₺){" "}
                <span className="font-normal text-[var(--text-muted)]">
                  (isteğe bağlı özel)
                </span>
              </label>
              <Input
                id="op-custom-hourly-rate"
                inputMode="decimal"
                placeholder={`Varsayılan: ${pricingSettings.hourlyRate} ₺`}
                value={hourlyRateOverride}
                onChange={(e) => setHourlyRateOverride(e.target.value)}
                aria-invalid={Boolean(fieldErrors.hourlyRateOverride)}
              />
              {fieldErrors.hourlyRateOverride?.[0] ? (
                <p className="text-xs text-[var(--danger-ink)]">
                  {fieldErrors.hourlyRateOverride[0]}
                </p>
              ) : null}
            </div>
          </div>

          <OperationPricePreview
            generalPricing={pricingSettings}
            customerOverrides={selectedCustomer?.priceOverrides ?? []}
            targetDate={operationDate}
            pricingModel={pricingModel}
            sprayedDecare={sprayedDecare}
            durationHours={durationHours}
            travelHours={travelHours}
            billableTravel={billableTravel}
            extraFee={extraFee}
            discount={discount}
            decareRateOverride={decareRateOverride}
            hourlyRateOverride={hourlyRateOverride}
            totalAmountOverride={totalAmountOverride}
            onTotalAmountOverrideChange={setTotalAmountOverride}
            totalAmountError={fieldErrors.totalAmountOverride?.[0]}
            fixedRates={
              editingOperation?.pricing
                ? {
                    hourlyRate: editingOperation.pricing.hourlyRateSnapshot,
                    decareRate: editingOperation.pricing.decareRateSnapshot,
                    vatRate: editingOperation.pricing.vatRateSnapshot,
                    vatMode: editingOperation.pricing.vatModeSnapshot,
                    priceSource: editingOperation.pricing.priceSource,
                  }
                : null
            }
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="op-due-type" className="text-xs font-semibold">
                Ödeme Vadesi
              </label>
              <select
                id="op-due-type"
                value={dueType}
                onChange={(e) => setDueType(e.target.value as PaymentDueTypeValue)}
                className={SELECT_CLASS}
              >
                {Object.entries(DUE_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {dueType === "FIXED" ? (
              <div className="space-y-1">
                <label htmlFor="op-due-date" className="text-xs font-semibold">
                  Vade Tarihi *
                </label>
                <Input
                  id="op-due-date"
                  type="date"
                  value={paymentDueDate}
                  onChange={(e) => setPaymentDueDate(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.paymentDueDate)}
                />
                {fieldErrors.paymentDueDate?.[0] ? (
                  <p className="text-xs text-[var(--danger-ink)]">
                    {fieldErrors.paymentDueDate[0]}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1">
              <label htmlFor="op-chem" className="text-xs font-semibold">
                İlaç Tedariki
              </label>
              <select
                id="op-chem"
                value={chemicalSuppliedBy}
                onChange={(e) =>
                  setChemicalSuppliedBy(e.target.value as ChemicalSupplierValue)
                }
                className={SELECT_CLASS}
              >
                {Object.entries(CHEMICAL_SUPPLIER_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <OperationFleetWeatherSection
            fieldId={fieldId}
            operationDate={operationDate}
            isEditing={Boolean(editingOperation)}
            droneId={droneId}
            onDroneIdChange={setDroneId}
            drones={drones}
            weatherWindKmh={weatherWindKmh}
            onWeatherWindChange={setWeatherWindKmh}
            weatherTempC={weatherTempC}
            onWeatherTempChange={setWeatherTempC}
            chemicalStocks={chemicalStocks}
            chemicalUsages={chemicalUsages}
            onChemicalUsagesChange={setChemicalUsages}
            selectClassName={SELECT_CLASS}
          />

          <div className="space-y-1">
            <label htmlFor="op-notes" className="text-xs font-semibold">
              Notlar
            </label>
            <Textarea
              id="op-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Operasyon veya ilaçlama notu..."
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
              <span>{editingOperation ? "Güncelle" : "Operasyonu Kaydet"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
