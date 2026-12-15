"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTR, getIstanbulTodayString } from "@/lib/date";
import {
  createPriceOverrideAction,
  deletePriceOverrideAction,
} from "@/server/actions/pricing.actions";
import type { CustomerPriceOverrideDTO } from "@/server/services/pricing.service";

export interface CustomerPriceOverridesSectionProps {
  customerId: string;
  overrides: CustomerPriceOverrideDTO[];
  onChanged: () => void;
}

export function CustomerPriceOverridesSection({
  customerId,
  overrides,
  onChanged,
}: CustomerPriceOverridesSectionProps) {
  const todayIso = getIstanbulTodayString();
  const [decareRate, setDecareRate] = useState("");
  const [hourlyRate, setHourlyRate] = useState("");
  const [validFrom, setValidFrom] = useState(todayIso);
  const [validTo, setValidTo] = useState("");
  const [note, setNote] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] =
    useState<CustomerPriceOverrideDTO | null>(null);
  const [isSaving, startSaving] = useTransition();
  const [isDeleting, startDeleting] = useTransition();

  function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startSaving(async () => {
      const res = await createPriceOverrideAction({
        customerId,
        decareRate: decareRate.trim() || null,
        hourlyRate: hourlyRate.trim() || null,
        validFrom,
        validTo: validTo.trim() || null,
        note,
      });

      if (!res.ok) {
        setFormError(res.error.message);
        setFieldErrors(res.error.fieldErrors ?? {});
        toast.error(res.error.message);
        return;
      }

      toast.success("Müşteriye özel fiyat tanımlandı.");
      setDecareRate("");
      setHourlyRate("");
      setValidTo("");
      setNote("");
      onChanged();
    });
  }

  function handleConfirmDelete() {
    if (!deletingTarget) return;
    startDeleting(async () => {
      const res = await deletePriceOverrideAction({
        id: deletingTarget.id,
        customerId,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Özel fiyat kaydı kaldırıldı.");
      setDeletingTarget(null);
      onChanged();
    });
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleCreate}
        className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
      >
        <div>
          <h3 className="text-sm font-bold text-[var(--text)]">
            Yeni Özel Fiyat Tanımla
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Geçerlilik aralığında bu müşteri için genel tarife yerine özel birim
            fiyat uygulanır.
          </p>
        </div>

        {formError ? (
          <div
            role="alert"
            className="rounded-[var(--radius-input)] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]"
          >
            {formError}
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <label htmlFor="ovr-decare" className="text-xs font-semibold">
              Özel Dönüm Fiyatı (₺)
            </label>
            <Input
              id="ovr-decare"
              value={decareRate}
              onChange={(e) => setDecareRate(e.target.value)}
              inputMode="decimal"
              placeholder="Örn: 95.00"
              aria-invalid={Boolean(fieldErrors.decareRate)}
            />
            {fieldErrors.decareRate?.[0] ? (
              <p className="text-xs text-[var(--danger-ink)]">
                {fieldErrors.decareRate[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="ovr-hourly" className="text-xs font-semibold">
              Özel Saat Fiyatı (₺)
            </label>
            <Input
              id="ovr-hourly"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              inputMode="decimal"
              placeholder="Örn: 1300.00"
              aria-invalid={Boolean(fieldErrors.hourlyRate)}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="ovr-from" className="text-xs font-semibold">
              Başlangıç *
            </label>
            <Input
              id="ovr-from"
              type="date"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              aria-invalid={Boolean(fieldErrors.validFrom)}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="ovr-to" className="text-xs font-semibold">
              Bitiş (Opsiyonel)
            </label>
            <Input
              id="ovr-to"
              type="date"
              value={validTo}
              onChange={(e) => setValidTo(e.target.value)}
              aria-invalid={Boolean(fieldErrors.validTo)}
            />
            {fieldErrors.validTo?.[0] ? (
              <p className="text-xs text-[var(--danger-ink)]">
                {fieldErrors.validTo[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="ovr-note" className="text-xs font-semibold">
              Not
            </label>
            <Input
              id="ovr-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Sezonluk anlaşma..."
            />
          </div>
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={isSaving}>
            {isSaving ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Plus className="size-4" aria-hidden="true" />
            )}
            <span>Özel Fiyat Ekle</span>
          </Button>
        </div>
      </form>

      {overrides.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Özel fiyat tanımlı değil"
          description="Bu müşteri için şu anda genel işletme tarifesi geçerlidir."
        />
      ) : (
        <div className="divide-y divide-[var(--border)] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
          {overrides.map((ovr) => {
            const isExpired = ovr.validTo !== null && ovr.validTo < todayIso;
            const isFuture = ovr.validFrom > todayIso;
            const badge = isExpired
              ? { variant: "overdue" as const, label: "Süresi Doldu" }
              : isFuture
                ? { variant: "pending" as const, label: "Planlı" }
                : { variant: "completed" as const, label: "Aktif" };

            return (
              <div
                key={ovr.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge variant={badge.variant} label={badge.label} />
                    <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                      {formatDateTR(ovr.validFrom)} –{" "}
                      {ovr.validTo ? formatDateTR(ovr.validTo) : "Süresiz"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    {ovr.decareRate ? (
                      <span>
                        Dönüm:{" "}
                        <MoneyText amount={ovr.decareRate} size="sm" />
                      </span>
                    ) : null}
                    {ovr.hourlyRate ? (
                      <span>
                        Saat:{" "}
                        <MoneyText amount={ovr.hourlyRate} size="sm" />
                      </span>
                    ) : null}
                  </div>
                  {ovr.note ? (
                    <p className="text-xs text-[var(--text-muted)]">{ovr.note}</p>
                  ) : null}
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-[var(--danger-ink)]"
                  onClick={() => setDeletingTarget(ovr)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  <span>Kaldır</span>
                </Button>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingTarget)}
        onOpenChange={(open) => !open && setDeletingTarget(null)}
        title="Özel fiyatı kaldır"
        description="Bu özel fiyat tanımı kaldırılacak. Geçmiş operasyon tutarları etkilenmez."
        confirmLabel="Evet, Kaldır"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
