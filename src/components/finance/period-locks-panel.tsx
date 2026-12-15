"use client";

import { useState, useTransition } from "react";
import { Loader2, Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTimeTR } from "@/lib/date";
import {
  lockPeriodAction,
  unlockPeriodAction,
} from "@/server/actions/finance-advanced.actions";
import type { PeriodLockDTO } from "@/server/services/period-lock.service";

export interface PeriodLocksPanelProps {
  defaultMonth: string;
  locks: PeriodLockDTO[];
  onChanged: () => void;
}

export function PeriodLocksPanel({
  defaultMonth,
  locks,
  onChanged,
}: PeriodLocksPanelProps) {
  const [month, setMonth] = useState(defaultMonth);
  const [note, setNote] = useState("");
  const [unlockingMonth, setUnlockingMonth] = useState<string | null>(null);
  const [unlockReason, setUnlockReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleLock(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await lockPeriodAction({ month, note: note || undefined });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`${month} dönemi kapatıldı ve kilitlendi.`);
      setNote("");
      onChanged();
    });
  }

  function handleUnlock(targetMonth: string) {
    startTransition(async () => {
      const res = await unlockPeriodAction({
        month: targetMonth,
        reason: unlockReason,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(`${targetMonth} dönemi geçici olarak açıldı.`);
      setUnlockingMonth(null);
      setUnlockReason("");
      onChanged();
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
        <div className="mb-4 flex items-center gap-2">
          <Lock className="size-5 text-[var(--primary)]" aria-hidden="true" />
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Muhasebe Dönemini Kapat
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Kapatılan aya yeni gelir, gider, tahsilat veya ters kayıt
              işlenemez. Yalnız ADMIN gerekçe ile geçici açabilir.
            </p>
          </div>
        </div>

        <form onSubmit={handleLock} className="grid gap-3 sm:grid-cols-6">
          <Input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            required
            className="sm:col-span-2"
            aria-label="Kapatılacak ay"
          />
          <Input
            placeholder="Kapanış notu (isteğe bağlı)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="sm:col-span-3"
          />
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Lock className="size-4" aria-hidden="true" />
            )}
            <span>Dönemi Kilitle</span>
          </Button>
        </form>
      </section>

      <section className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
        <div className="border-b border-[var(--border)] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[var(--text)]">
            Dönem Kilit Geçmişi ({locks.length})
          </h3>
        </div>
        {locks.length === 0 ? (
          <p className="p-5 text-sm text-[var(--text-muted)]">
            Henüz kapatılmış bir dönem yok.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {locks.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-[var(--text)]">
                      {item.month}
                    </span>
                    <span
                      className={
                        item.isLocked
                          ? "inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--danger-ink)]"
                          : "inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]"
                      }
                    >
                      {item.isLocked ? (
                        <Lock className="size-3" aria-hidden="true" />
                      ) : (
                        <Unlock className="size-3" aria-hidden="true" />
                      )}
                      {item.isLocked ? "Kilitli" : "Geçici Açık"}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Kilitleyen: {item.lockedByName} ({formatDateTimeTR(item.lockedAt)})
                    {item.note ? ` · Not: ${item.note}` : ""}
                  </p>
                  {!item.isLocked && item.unlockReason ? (
                    <p className="text-xs text-[var(--accent-ink)]">
                      Açılma nedeni ({item.unlockedByName}): {item.unlockReason}
                    </p>
                  ) : null}
                </div>

                {item.isLocked ? (
                  unlockingMonth === item.month ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        placeholder="Açma nedeni (en az 5 karakter)"
                        value={unlockReason}
                        onChange={(e) => setUnlockReason(e.target.value)}
                        className="h-9 w-60 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending || unlockReason.trim().length < 5}
                        onClick={() => handleUnlock(item.month)}
                      >
                        Onayla
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setUnlockingMonth(null)}
                      >
                        Vazgeç
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setUnlockingMonth(item.month);
                        setUnlockReason("");
                      }}
                    >
                      <Unlock className="size-3.5" aria-hidden="true" />
                      <span>Geçici Aç</span>
                    </Button>
                  )
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
