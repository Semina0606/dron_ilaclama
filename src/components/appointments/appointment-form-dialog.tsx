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
  getIstanbulTodayString,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import { WeatherInlinePreview } from "@/components/weather/weather-inline-preview";
import { createAdminAppointmentAction } from "@/server/actions/appointment.actions";

export interface SelectCustomerOption {
  id: string;
  fullName: string;
  region: string;
  fields: Array<{ id: string; name: string; areaDecare: string; cropType: string }>;
}

export interface AppointmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customers: SelectCustomerOption[];
  onCreated?: () => void;
}

export function AppointmentFormDialog(props: AppointmentFormDialogProps) {
  if (!props.open) return null;
  return <AppointmentFormDialogInner {...props} />;
}

function AppointmentFormDialogInner({
  open,
  onOpenChange,
  customers,
  onCreated,
}: AppointmentFormDialogProps) {
  const [customerId, setCustomerId] = useState("");
  const [fieldId, setFieldId] = useState("");
  const [date, setDate] = useState(() => getIstanbulTodayString());
  const [timeSlot, setTimeSlot] = useState<AppointmentTimeSlotKey>("MORNING");
  const [estimatedDecare, setEstimatedDecare] = useState("");
  const [serviceType, setServiceType] = useState("Dron İlaçlama");
  const [preferredNote, setPreferredNote] = useState("");
  const [autoApprove, setAutoApprove] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedCustomer = customers.find((c) => c.id === customerId) ?? null;

  function handleCustomerChange(nextCustomerId: string) {
    setCustomerId(nextCustomerId);
    setFieldId("");
  }

  function handleFieldChange(nextFieldId: string) {
    setFieldId(nextFieldId);
    const field = selectedCustomer?.fields.find((f) => f.id === nextFieldId);
    if (field) {
      setEstimatedDecare(field.areaDecare);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const result = await createAdminAppointmentAction({
        customerId,
        fieldId,
        date,
        timeSlot,
        estimatedDecare,
        serviceType,
        preferredNote,
        autoApprove,
      });

      if (!result.ok) {
        setErrorMsg(result.error.message);
        toast.error(result.error.message);
        return;
      }

      toast.success("Randevu oluşturuldu.");
      onOpenChange(false);
      onCreated?.();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[var(--text)]">
            Yeni Randevu Planla
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            Seçilen tarih ve zaman diliminin kapasitesi otomatik kontrol edilir.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
            >
              {errorMsg}
            </div>
          ) : null}

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="appt-cust" className="block text-sm font-semibold text-[var(--text)]">
                Müşteri *
              </label>
              <select
                id="appt-cust"
                value={customerId}
                onChange={(e) => handleCustomerChange(e.target.value)}
                disabled={isPending}
                required
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="">Müşteri seçin...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName} ({c.region})
                  </option>
                ))}
              </select>
            </div>

            {selectedCustomer && selectedCustomer.fields.length > 0 ? (
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="appt-field" className="block text-sm font-semibold text-[var(--text)]">
                  Tarla (isteğe bağlı)
                </label>
                <select
                  id="appt-field"
                  value={fieldId}
                  onChange={(e) => handleFieldChange(e.target.value)}
                  disabled={isPending}
                  className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
                >
                  <option value="">Tarla seçin...</option>
                  {selectedCustomer.fields.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} — {f.cropType} ({f.areaDecare} da)
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="appt-date" className="block text-sm font-semibold text-[var(--text)]">
                Tarih *
              </label>
              <Input
                id="appt-date"
                type="date"
                min={getIstanbulTodayString()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="appt-slot" className="block text-sm font-semibold text-[var(--text)]">
                Zaman Dilimi *
              </label>
              <select
                id="appt-slot"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value as AppointmentTimeSlotKey)}
                disabled={isPending}
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                {(Object.keys(TIME_SLOT_CONFIG) as AppointmentTimeSlotKey[]).map((key) => (
                  <option key={key} value={key}>
                    {TIME_SLOT_CONFIG[key].label} ({TIME_SLOT_CONFIG[key].rangeLabel})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="appt-decare" className="block text-sm font-semibold text-[var(--text)]">
                Tahmini Dönüm *
              </label>
              <Input
                id="appt-decare"
                inputMode="decimal"
                value={estimatedDecare}
                onChange={(e) => setEstimatedDecare(e.target.value)}
                placeholder="Örn. 50"
                disabled={isPending}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="appt-service" className="block text-sm font-semibold text-[var(--text)]">
                Hizmet Türü *
              </label>
              <Input
                id="appt-service"
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                disabled={isPending}
                required
              />
            </div>

            <div className="sm:col-span-2">
              <WeatherInlinePreview fieldId={fieldId || null} dateStr={date} />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label htmlFor="appt-note" className="block text-sm font-semibold text-[var(--text)]">
                Not
              </label>
              <Textarea
                id="appt-note"
                rows={2}
                value={preferredNote}
                onChange={(e) => setPreferredNote(e.target.value)}
                placeholder="İlaç türü, yol tarifi veya saat tercihi"
                disabled={isPending}
                className="rounded-[12px] border-[var(--control-border)] bg-[var(--surface)]"
              />
            </div>

            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-[var(--text)] sm:col-span-2">
              <input
                type="checkbox"
                checked={autoApprove}
                onChange={(e) => setAutoApprove(e.target.checked)}
                disabled={isPending}
                className="size-4 accent-[var(--primary)]"
              />
              <span>Randevuyu doğrudan Onaylandı olarak kaydet</span>
            </label>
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
              <span>{isPending ? "Kaydediliyor..." : "Randevu Oluştur"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
