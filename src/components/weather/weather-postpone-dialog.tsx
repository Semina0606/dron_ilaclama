"use client";

import { useState, useTransition, type FormEvent } from "react";
import { CloudRainWind, Loader2 } from "lucide-react";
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
  addDaysDateOnly,
  formatDateTR,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import { postponeAppointmentWeatherAction } from "@/server/actions/weather.actions";
import type { AppointmentDTO } from "@/server/services/appointment.service";

export interface WeatherPostponeDialogProps {
  appointment: AppointmentDTO | null;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}

export function WeatherPostponeDialog(props: WeatherPostponeDialogProps) {
  if (!props.appointment) return null;
  return (
    <WeatherPostponeDialogInner
      appointment={props.appointment}
      onOpenChange={props.onOpenChange}
      onDone={props.onDone}
    />
  );
}

function WeatherPostponeDialogInner({
  appointment,
  onOpenChange,
  onDone,
}: {
  appointment: AppointmentDTO;
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const [newDate, setNewDate] = useState(() =>
    addDaysDateOnly(appointment.date, 1),
  );
  const [newTimeSlot, setNewTimeSlot] = useState<AppointmentTimeSlotKey>(
    appointment.timeSlot,
  );
  const [note, setNote] = useState("Elverişsiz hava koşulları nedeniyle ertelendi.");
  const [sendCustomerNotification, setSendCustomerNotification] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);

    startTransition(async () => {
      const res = await postponeAppointmentWeatherAction({
        appointmentId: appointment.id,
        newDate,
        newTimeSlot,
        note,
        sendCustomerNotification,
      });

      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }

      toast.success(
        res.data.notificationSent
          ? "Randevu ertelendi ve müşteriye hava bildirimi gönderildi."
          : "Randevu hava koşulları nedeniyle ertelendi.",
      );
      onOpenChange(false);
      onDone?.();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[var(--text)]">
            <CloudRainWind className="size-5 text-[var(--danger)]" aria-hidden="true" />
            <span>Hava Nedeniyle Ertele</span>
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            {appointment.customerName} müşterisinin{" "}
            {formatDateTR(appointment.date)} randevusunu yeni tarihe taşıyıp
            onayınızla müşteriye bildirin.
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="postpone-date"
                className="text-xs font-semibold text-[var(--text)]"
              >
                Yeni Tarih
              </label>
              <Input
                id="postpone-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                disabled={isPending}
                className="min-h-11"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="postpone-slot"
                className="text-xs font-semibold text-[var(--text)]"
              >
                Zaman Dilimi
              </label>
              <select
                id="postpone-slot"
                value={newTimeSlot}
                onChange={(e) =>
                  setNewTimeSlot(e.target.value as AppointmentTimeSlotKey)
                }
                disabled={isPending}
                className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                {(Object.keys(TIME_SLOT_CONFIG) as AppointmentTimeSlotKey[]).map(
                  (slot) => (
                    <option key={slot} value={slot}>
                      {TIME_SLOT_CONFIG[slot].label} (
                      {TIME_SLOT_CONFIG[slot].rangeLabel})
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="postpone-note"
              className="text-xs font-semibold text-[var(--text)]"
            >
              Erteleme Notu
            </label>
            <Textarea
              id="postpone-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={isPending}
            />
          </div>

          <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)]/60 p-3 text-sm">
            <input
              type="checkbox"
              checked={sendCustomerNotification}
              onChange={(e) => setSendCustomerNotification(e.target.checked)}
              disabled={isPending}
              className="mt-1 size-4 accent-[var(--primary)]"
            />
            <span>
              <strong className="block font-semibold text-[var(--text)]">
                Müşteriye SMS / E-posta bildirimi gönder
              </strong>
              <span className="text-xs text-[var(--text-muted)]">
                &ldquo;Hava Nedeniyle Erteleme&rdquo; şablonu kullanılır.
              </span>
            </span>
          </label>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
              className="min-h-11"
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending} className="min-h-11 gap-2">
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>Onayla ve Ertele</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
