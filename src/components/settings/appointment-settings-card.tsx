"use client";

import { useState, useTransition, type FormEvent } from "react";
import { CalendarOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateAppointmentSettingsAction } from "@/server/actions/appointment.actions";
import type { BusinessProfileDTO } from "@/server/services/business-profile.service";

const WEEKDAYS = [
  { value: 1, label: "Pzt" },
  { value: 2, label: "Sal" },
  { value: 3, label: "Çar" },
  { value: 4, label: "Per" },
  { value: 5, label: "Cum" },
  { value: 6, label: "Cmt" },
  { value: 0, label: "Paz" },
] as const;

export function AppointmentSettingsCard({
  initialProfile,
}: {
  initialProfile: BusinessProfileDTO;
}) {
  const [dailyCapacity, setDailyCapacity] = useState(String(initialProfile.dailyCapacity));
  const [slotCapacity, setSlotCapacity] = useState(String(initialProfile.slotCapacity));
  const [cancelCutoffHours, setCancelCutoffHours] = useState(
    String(initialProfile.cancelCutoffHours),
  );
  const [closedDays, setClosedDays] = useState<number[]>(initialProfile.closedDays);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function toggleDay(day: number) {
    setClosedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const result = await updateAppointmentSettingsAction({
        dailyCapacity: Number(dailyCapacity),
        slotCapacity: Number(slotCapacity),
        cancelCutoffHours: Number(cancelCutoffHours),
        closedDays,
      });

      if (!result.ok) {
        setErrorMsg(result.error.message);
        toast.error(result.error.message);
        return;
      }

      setDailyCapacity(String(result.data.dailyCapacity));
      setSlotCapacity(String(result.data.slotCapacity));
      setCancelCutoffHours(String(result.data.cancelCutoffHours));
      setClosedDays(result.data.closedDays);
      toast.success("Randevu ve kapasite kuralları kaydedildi.");
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow)]"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <CalendarOff className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-[var(--text)]">
            Randevu Kapasitesi & İptal Kuralları
          </h2>
          <p className="text-sm text-[var(--text-muted)]">
            Günlük ekip/dron kapasitesi, haftalık kapalı günler ve müşteri portalı iptal/erteleme
            saat sınırı.
          </p>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="daily-cap" className="block text-sm font-semibold text-[var(--text)]">
            Günlük Kapasite
          </label>
          <Input
            id="daily-cap"
            type="number"
            min={1}
            max={50}
            value={dailyCapacity}
            onChange={(e) => setDailyCapacity(e.target.value)}
            disabled={isPending}
          />
          <p className="text-xs text-[var(--text-muted)]">Bir günde alınabilecek toplam randevu.</p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="slot-cap" className="block text-sm font-semibold text-[var(--text)]">
            Dilim Kapasitesi (Ekip/Dron)
          </label>
          <Input
            id="slot-cap"
            type="number"
            min={1}
            max={20}
            value={slotCapacity}
            onChange={(e) => setSlotCapacity(e.target.value)}
            disabled={isPending}
          />
          <p className="text-xs text-[var(--text-muted)]">Sabah / Öğle / Öğleden sonra sınırı.</p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cancel-cutoff" className="block text-sm font-semibold text-[var(--text)]">
            Müşteri İptal/Erteleme Sınırı (Saat)
          </label>
          <Input
            id="cancel-cutoff"
            type="number"
            min={0}
            max={168}
            value={cancelCutoffHours}
            onChange={(e) => setCancelCutoffHours(e.target.value)}
            disabled={isPending}
          />
          <p className="text-xs text-[var(--text-muted)]">
            Randevuya X saatten az kala yalnız yönetici değiştirebilir.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-sm font-semibold text-[var(--text)]">
          Haftalık Kapalı Günler
        </span>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => {
            const active = closedDays.includes(day.value);
            return (
              <button
                key={day.value}
                type="button"
                aria-pressed={active}
                disabled={isPending}
                onClick={() => toggleDay(day.value)}
                className={cn(
                  "min-h-11 min-w-12 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                  active
                    ? "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger-ink)]"
                    : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]",
                )}
              >
                {day.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          <span>{isPending ? "Kaydediliyor..." : "Kuralları Kaydet"}</span>
        </Button>
      </div>
    </form>
  );
}
