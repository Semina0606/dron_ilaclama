"use client";

import { useState, useTransition, type FormEvent } from "react";
import { CalendarOff, Loader2, Trash2 } from "lucide-react";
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
  formatDateTR,
  getIstanbulTodayString,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import {
  cancelAdminAppointmentAction,
  createBlockedDateAction,
  deleteBlockedDateAction,
  rescheduleAdminAppointmentAction,
} from "@/server/actions/appointment.actions";
import type {
  AppointmentDTO,
  BlockedDateDTO,
} from "@/server/services/appointment.service";

export function RescheduleAppointmentDialog(props: {
  appointment: AppointmentDTO | null;
  onClose: () => void;
  onDone: () => void;
  onSubmitCustom?: (payload: {
    id: string;
    date: string;
    timeSlot: AppointmentTimeSlotKey;
  }) => Promise<{ ok: boolean; error?: { message: string } }>;
}) {
  if (!props.appointment) return null;
  return (
    <RescheduleAppointmentDialogInner
      key={props.appointment.id}
      appointment={props.appointment}
      onClose={props.onClose}
      onDone={props.onDone}
      onSubmitCustom={props.onSubmitCustom}
    />
  );
}

function RescheduleAppointmentDialogInner({
  appointment,
  onClose,
  onDone,
  onSubmitCustom,
}: {
  appointment: AppointmentDTO;
  onClose: () => void;
  onDone: () => void;
  onSubmitCustom?: (payload: {
    id: string;
    date: string;
    timeSlot: AppointmentTimeSlotKey;
  }) => Promise<{ ok: boolean; error?: { message: string } }>;
}) {
  const [date, setDate] = useState(appointment.date);
  const [timeSlot, setTimeSlot] = useState<AppointmentTimeSlotKey>(appointment.timeSlot);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appointment) return;
    setErrorMsg(null);

    startTransition(async () => {
      const payload = { id: appointment.id, date, timeSlot };
      const res = onSubmitCustom
        ? await onSubmitCustom(payload)
        : await rescheduleAdminAppointmentAction(payload);

      if (!res.ok) {
        const msg = res.error?.message ?? "Randevu ertelenemedi.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      toast.success("Randevu tarihi güncellendi.");
      onClose();
      onDone();
    });
  }

  return (
    <Dialog open={Boolean(appointment)} onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[var(--text)]">
            Randevuyu Ertele
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            {appointment?.customerName} için yeni tarih ve zaman dilimi seçin.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
            >
              {errorMsg}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="resch-date" className="block text-sm font-semibold text-[var(--text)]">
              Yeni Tarih *
            </label>
            <Input
              id="resch-date"
              type="date"
              min={getIstanbulTodayString()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={isPending}
              required
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="resch-slot" className="block text-sm font-semibold text-[var(--text)]">
              Zaman Dilimi *
            </label>
            <select
              id="resch-slot"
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
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              <span>Tarihi Güncelle</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CancelAppointmentDialog(props: {
  appointment: AppointmentDTO | null;
  onClose: () => void;
  onDone: () => void;
  onSubmitCustom?: (payload: {
    id: string;
    cancelReason: string;
  }) => Promise<{ ok: boolean; error?: { message: string } }>;
}) {
  if (!props.appointment) return null;
  return (
    <CancelAppointmentDialogInner
      key={props.appointment.id}
      appointment={props.appointment}
      onClose={props.onClose}
      onDone={props.onDone}
      onSubmitCustom={props.onSubmitCustom}
    />
  );
}

function CancelAppointmentDialogInner({
  appointment,
  onClose,
  onDone,
  onSubmitCustom,
}: {
  appointment: AppointmentDTO;
  onClose: () => void;
  onDone: () => void;
  onSubmitCustom?: (payload: {
    id: string;
    cancelReason: string;
  }) => Promise<{ ok: boolean; error?: { message: string } }>;
}) {
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!appointment) return;
    setErrorMsg(null);

    startTransition(async () => {
      const payload = { id: appointment.id, cancelReason: reason };
      const res = onSubmitCustom
        ? await onSubmitCustom(payload)
        : await cancelAdminAppointmentAction(payload);

      if (!res.ok) {
        const msg = res.error?.message ?? "Randevu iptal edilemedi.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      toast.success("Randevu iptal edildi.");
      onClose();
      onDone();
    });
  }

  return (
    <Dialog open={Boolean(appointment)} onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold text-[var(--text)]">
            Randevuyu İptal Et
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            İptal işlemi için kısa bir neden girmeniz zorunludur.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
            >
              {errorMsg}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="cancel-reason" className="block text-sm font-semibold text-[var(--text)]">
              İptal Nedeni *
            </label>
            <Textarea
              id="cancel-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Örn. Yağış/rüzgar nedeniyle ertelendi veya müşteri vazgeçti."
              disabled={isPending}
              required
              className="rounded-[12px] border-[var(--control-border)] bg-[var(--surface)]"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
              Vazgeç
            </Button>
            <Button type="submit" variant="destructive" disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              <span>İptal Et</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BlockedDatesDialog({
  open,
  onOpenChange,
  blockedDates,
  isAdmin,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blockedDates: BlockedDateDTO[];
  isAdmin: boolean;
  onChanged: () => void;
}) {
  const [date, setDate] = useState(getIstanbulTodayString());
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createBlockedDateAction({ date, reason });
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      setReason("");
      toast.success("Kapalı gün eklendi.");
      onChanged();
    });
  }

  function handleRemove(id: string) {
    startTransition(async () => {
      const res = await deleteBlockedDateAction({ id });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Kapalı gün kaldırıldı.");
      onChanged();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-bold text-[var(--text)]">
            <CalendarOff className="size-5 text-[var(--danger)]" aria-hidden="true" />
            <span>Kapalı / Tatil / Bakım Günleri</span>
          </DialogTitle>
          <DialogDescription className="text-sm text-[var(--text-muted)]">
            Kapalı gün olarak eklenen tarihlere ne portaldan ne de herkese açık formdan randevu alınabilir.
          </DialogDescription>
        </DialogHeader>

        {isAdmin ? (
          <form onSubmit={handleAdd} className="space-y-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
            {errorMsg ? (
              <p role="alert" className="text-xs font-medium text-[var(--danger-ink)]">
                {errorMsg}
              </p>
            ) : null}
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Input
                type="date"
                aria-label="Kapalı tarih"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                disabled={isPending}
                required
              />
              <Input
                value={reason}
                aria-label="Kapalı gün nedeni"
                onChange={(e) => setReason(e.target.value)}
                placeholder="Örn. Dron bakımı, Resmi tatil"
                disabled={isPending}
                required
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                <span>Kapalı Gün Ekle</span>
              </Button>
            </div>
          </form>
        ) : null}

        <div className="space-y-2">
          {blockedDates.length === 0 ? (
            <p className="py-4 text-center text-sm text-[var(--text-muted)]">
              Tanımlı kapalı gün yok.
            </p>
          ) : (
            blockedDates.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm"
              >
                <div>
                  <span className="font-bold tabular-nums text-[var(--text)]">
                    {formatDateTR(item.date)}
                  </span>
                  <span className="ml-2 text-[var(--text-muted)]">{item.reason}</span>
                </div>
                {isAdmin ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isPending}
                    aria-label={`${formatDateTR(item.date)} kaldır`}
                    onClick={() => handleRemove(item.id)}
                  >
                    <Trash2 className="size-4 text-[var(--danger)]" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
