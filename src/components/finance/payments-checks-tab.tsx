"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Loader2, XCircle } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import { CHECK_STATUS_LABELS } from "@/lib/finance-constants";
import { updateCheckStatusAction } from "@/server/actions/finance-advanced.actions";
import type { CheckRowDTO } from "@/server/services/finance-reports.service";

export function PaymentsChecksTab({
  checks,
  onChanged,
}: {
  checks: CheckRowDTO[];
  onChanged: () => void;
}) {
  const [bouncingCheck, setBouncingCheck] = useState<CheckRowDTO | null>(null);
  const [bounceReason, setBounceReason] = useState("");
  const [isPending, startTransition] = useTransition();

  const dueSoonChecks = checks.filter((c) => c.isDueSoon);

  function handleMarkCashed(chk: CheckRowDTO) {
    startTransition(async () => {
      const res = await updateCheckStatusAction({
        transactionId: chk.id,
        checkStatus: "CASHED",
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Çek tahsil edildi olarak işaretlendi.");
      onChanged();
    });
  }

  function handleMarkBounced(e: React.FormEvent) {
    e.preventDefault();
    if (!bouncingCheck) return;
    startTransition(async () => {
      const res = await updateCheckStatusAction({
        transactionId: bouncingCheck.id,
        checkStatus: "BOUNCED",
        reason: bounceReason,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        "Karşılıksız çek için ters kayıt oluşturuldu ve alacak yeniden açıldı.",
      );
      setBouncingCheck(null);
      setBounceReason("");
      onChanged();
    });
  }

  return (
    <div className="space-y-4">
      {dueSoonChecks.length > 0 ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-4 py-3 text-sm font-medium text-[var(--accent-ink)]"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Vadesi 7 gün içinde dolacak veya geçmiş {dueSoonChecks.length}{" "}
            bekleyen çek bulunuyor.
          </span>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
        {checks.length === 0 ? (
          <p className="p-6 text-center text-sm text-[var(--text-muted)]">
            Henüz çek kaydı bulunmuyor.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3">Çek No</th>
                  <th className="px-4 py-3">Müşteri / Açıklama</th>
                  <th className="px-4 py-3">Vade Tarihi</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3 text-right">Tutar</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {checks.map((chk) => (
                  <tr key={chk.id} className="hover:bg-[var(--surface-2)]/50">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[var(--text)]">
                      {chk.checkNo}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--text)]">
                        {chk.customerName ??
                          (chk.type === "INCOME" ? "Gelir Çeki" : "Gider Çeki")}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {chk.description || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[var(--text)]">
                      {chk.checkDueDate ? formatDateTR(chk.checkDueDate) : "—"}
                      {chk.isDueSoon ? (
                        <span className="block font-semibold text-[var(--accent-ink)]">
                          Vade yaklaştı
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          chk.checkStatus === "BOUNCED"
                            ? "rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--danger-ink)]"
                            : chk.checkStatus === "CASHED"
                              ? "rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]"
                              : "rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]"
                        }
                      >
                        {CHECK_STATUS_LABELS[chk.checkStatus]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums-money">
                      {formatMoneyTR(chk.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {chk.checkStatus === "PENDING" ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => handleMarkCashed(chk)}
                          >
                            <CheckCircle2
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            <span>Tahsil Edildi</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => {
                              setBouncingCheck(chk);
                              setBounceReason("");
                            }}
                          >
                            <XCircle className="size-3.5" aria-hidden="true" />
                            <span>Karşılıksız</span>
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(bouncingCheck)}
        onOpenChange={(open) => !open && setBouncingCheck(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Çeki Karşılıksız İşaretle</DialogTitle>
            <DialogDescription>
              #{bouncingCheck?.checkNo} numaralı çek karşılıksız olarak
              işaretlenecek; otomatik ters kayıt oluşturulup ilgili müşteri
              alacağı yeniden açılacaktır.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleMarkBounced} className="space-y-4">
            <Textarea
              rows={3}
              placeholder="Karşılıksız nedeni (en az 3 karakter)..."
              value={bounceReason}
              onChange={(e) => setBounceReason(e.target.value)}
              required
              minLength={3}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setBouncingCheck(null)}
              >
                Vazgeç
              </Button>
              <Button type="submit" variant="destructive" disabled={isPending}>
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Karşılıksız İşaretle</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
