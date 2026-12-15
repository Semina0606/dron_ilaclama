"use client";

import { useState, useTransition } from "react";
import { BellRing, Clock, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateReminderSettingsAction } from "@/server/actions/notification.actions";
import type { ReminderSettingsDTO } from "@/server/services/notification-settings.service";

interface ReminderSettingsCardProps {
  initial: ReminderSettingsDTO;
}

export function ReminderSettingsCard({ initial }: ReminderSettingsCardProps) {
  const [form, setForm] = useState(initial);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updateReminderSettingsAction(form);
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      setForm(res.data);
      toast.success("Hatırlatma kuralları güncellendi.");
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]"
    >
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <BellRing className="size-5" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Otomatik Hatırlatma Kuralları
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Günlük görevler Türkiye saatiyle (Europe/Istanbul) çalışır; hasatta ödeme (tarihsiz) alacaklara otomatik mesaj gönderilmez.
          </p>
        </div>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger-ink)]"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <label htmlFor="paymentDaysBefore" className="text-xs font-semibold text-[var(--text)]">Vadeden kaç gün önce</label>
          <Input
            id="paymentDaysBefore"
            type="number"
            min={0}
            max={30}
            value={form.paymentDaysBefore}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                paymentDaysBefore: Number(e.target.value),
              }))
            }
          />
          <p className="text-xs text-[var(--text-muted)]">0 = kapalı (varsayılan 3)</p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="paymentDaysAfter" className="text-xs font-semibold text-[var(--text)]">Vadeden kaç gün sonra</label>
          <Input
            id="paymentDaysAfter"
            type="number"
            min={0}
            max={60}
            value={form.paymentDaysAfter}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                paymentDaysAfter: Number(e.target.value),
              }))
            }
          />
          <p className="text-xs text-[var(--text-muted)]">Gecikme hatırlatması (varsayılan 3)</p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="appointmentDaysBefore" className="text-xs font-semibold text-[var(--text)]">Randevudan kaç gün önce</label>
          <Input
            id="appointmentDaysBefore"
            type="number"
            min={0}
            max={14}
            value={form.appointmentDaysBefore}
            onChange={(e) =>
              setForm((p) => ({
                ...p,
                appointmentDaysBefore: Number(e.target.value),
              }))
            }
          />
          <p className="text-xs text-[var(--text-muted)]">Onaylı randevular (varsayılan 1)</p>
        </div>

        <div className="space-y-1.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
            <Clock className="size-3.5" aria-hidden="true" />
            <span>İzinli Gönderim Saatleri (TR)</span>
          </span>
          <div className="flex items-center gap-2">
            <Input
              aria-label="Başlangıç saati"
              type="number"
              min={6}
              max={22}
              value={form.quietHourStart}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  quietHourStart: Number(e.target.value),
                }))
              }
            />
            <span className="text-xs font-semibold text-[var(--text-muted)]">–</span>
            <Input
              aria-label="Bitiş saati"
              type="number"
              min={7}
              max={23}
              value={form.quietHourEnd}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  quietHourEnd: Number(e.target.value),
                }))
              }
            />
          </div>
          <p className="text-xs text-[var(--text-muted)]">Dışındaki saatler sessiz saattir.</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 border-t border-[var(--border)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text)]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={form.paymentOnDueDay}
            onChange={(e) =>
              setForm((p) => ({ ...p, paymentOnDueDay: e.target.checked }))
            }
          />
          <span>Vade günü hatırlat</span>
        </label>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text)]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={form.smsEnabled}
            onChange={(e) =>
              setForm((p) => ({ ...p, smsEnabled: e.target.checked }))
            }
          />
          <span>Otomatik SMS aktif</span>
        </label>

        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text)]">
          <input
            type="checkbox"
            className="size-4 accent-[var(--primary)]"
            checked={form.emailEnabled}
            onChange={(e) =>
              setForm((p) => ({ ...p, emailEnabled: e.target.checked }))
            }
          />
          <span>Otomatik E-posta aktif</span>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="consecutiveFailureThreshold" className="text-xs font-semibold text-[var(--text)]">
              SMS Hata Alarmı
            </label>
            <Input
              id="consecutiveFailureThreshold"
              type="number"
              min={1}
              max={20}
              value={form.consecutiveFailureThreshold}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  consecutiveFailureThreshold: Number(e.target.value),
                }))
              }
            />
          </div>
          <div>
            <label htmlFor="minSmsBalanceWarning" className="text-xs font-semibold text-[var(--text)]">
              Min SMS Bakiye
            </label>
            <Input
              id="minSmsBalanceWarning"
              type="number"
              min={0}
              max={100000}
              value={form.minSmsBalanceWarning}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  minSmsBalanceWarning: Number(e.target.value),
                }))
              }
            />
          </div>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          <span>Kuralları Kaydet</span>
        </Button>
      </div>
    </form>
  );
}
