"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CalendarClock, Clock, Loader2, Sprout } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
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
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import { RECEIVABLE_STATUS_LABELS } from "@/lib/finance-constants";
import { setReceivableDueDateAction } from "@/server/actions/finance-advanced.actions";
import type { ReceivableRowDTO } from "@/server/services/finance-query.service";

export interface PaymentsReceivablesTabProps {
  todayStr: string;
  receivables: ReceivableRowDTO[];
  initialStatusFilter: string;
  onCollectPayment: (customerId: string) => void;
  onChanged: () => void;
}

export function PaymentsReceivablesTab({
  todayStr,
  receivables,
  initialStatusFilter,
  onCollectPayment,
  onChanged,
}: PaymentsReceivablesTabProps) {
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [dueModalRec, setDueModalRec] = useState<ReceivableRowDTO | null>(null);
  const [newDueDate, setNewDueDate] = useState(todayStr);
  const [isPending, startTransition] = useTransition();

  const filtered = receivables.filter((r) => {
    if (statusFilter === "OPEN") return r.status !== "PAID";
    if (statusFilter === "OVERDUE") return r.status === "OVERDUE";
    if (statusFilter === "AT_HARVEST") return r.status === "AT_HARVEST";
    if (statusFilter === "PAID") return r.status === "PAID";
    return true;
  });

  function handleSetDueDate(e: React.FormEvent) {
    e.preventDefault();
    if (!dueModalRec) return;
    startTransition(async () => {
      const res = await setReceivableDueDateAction({
        receivableId: dueModalRec.id,
        dueDate: newDueDate,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Vade tarihi belirlendi.");
      setDueModalRec(null);
      onChanged();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["OPEN", "Açık Alacaklar"],
            ["OVERDUE", "Gecikmiş"],
            ["AT_HARVEST", "Hasatta Ödeme"],
            ["PAID", "Ödendi"],
            ["ALL", "Tümü"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            type="button"
            size="sm"
            variant={statusFilter === key ? "default" : "outline"}
            onClick={() => setStatusFilter(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="Bu filtrede alacak kaydı yok"
          description="Operasyon tamamlandığında alacaklar otomatik olarak burada oluşur."
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3">Müşteri / Tarla</th>
                  <th className="px-4 py-3">Vade</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3 text-right">Toplam</th>
                  <th className="px-4 py-3 text-right">Ödenen</th>
                  <th className="px-4 py-3 text-right">Kalan</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filtered.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[var(--surface-2)]/50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/customers/${rec.customerId}`}
                        className="font-semibold text-[var(--text)] hover:text-[var(--primary-ink)] hover:underline"
                      >
                        {rec.customerName}
                      </Link>
                      <p className="text-xs text-[var(--text-muted)]">
                        {rec.fieldName} · {formatDateTR(rec.operationDate)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[var(--text)]">
                      {rec.dueDate ? (
                        <span>
                          {formatDateTR(rec.dueDate)}
                          {rec.overdueDays > 0 ? (
                            <span className="block font-semibold text-[var(--danger-ink)]">
                              {rec.overdueDays} gün gecikme
                            </span>
                          ) : null}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--info-ink)]">
                          <Sprout className="size-3.5" aria-hidden="true" />
                          Hasatta (tarihsiz)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          rec.status === "OVERDUE"
                            ? "rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--danger-ink)]"
                            : rec.status === "PAID"
                              ? "rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]"
                              : rec.status === "AT_HARVEST"
                                ? "rounded-full bg-[var(--info-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--info-ink)]"
                                : "rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]"
                        }
                      >
                        {RECEIVABLE_STATUS_LABELS[rec.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money text-[var(--text)]">
                      {formatMoneyTR(rec.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money text-[var(--primary-ink)]">
                      {formatMoneyTR(rec.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums-money text-[var(--text)]">
                      {formatMoneyTR(rec.remainingAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {rec.status === "AT_HARVEST" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setDueModalRec(rec);
                              setNewDueDate(todayStr);
                            }}
                          >
                            <CalendarClock
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            <span>Vade Belirle</span>
                          </Button>
                        ) : null}
                        {rec.status !== "PAID" ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => onCollectPayment(rec.customerId)}
                          >
                            Tahsilat
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(dueModalRec)}
        onOpenChange={(open) => !open && setDueModalRec(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Vade Tarihi Belirle</DialogTitle>
            <DialogDescription>
              {dueModalRec?.customerName} ({dueModalRec?.fieldName}) için
              hasatta ödeme alacağına kesin vade tarihi atayın.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSetDueDate} className="space-y-4">
            <Input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              required
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDueModalRec(null)}
              >
                Vazgeç
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Kaydet</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
