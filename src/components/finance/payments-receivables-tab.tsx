"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  Sprout,
} from "lucide-react";
import { toast } from "sonner";
import { SendReminderDialog } from "@/components/finance/send-reminder-dialog";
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
import { formatDateTR, formatDateTimeTR } from "@/lib/date";
import { RECEIVABLE_STATUS_LABELS } from "@/lib/finance-constants";
import { diffDaysDateOnly } from "@/lib/finance-math";
import { formatMoneyTR, formatPhoneTR } from "@/lib/format";
import {
  buildWhatsAppUrl,
  MESSAGE_TEMPLATE_META,
  renderMessageTemplate,
} from "@/lib/notification-templates";
import { setReceivableDueDateAction } from "@/server/actions/finance-advanced.actions";
import type { ReceivableRowDTO } from "@/server/services/finance-query.service";

export interface PaymentsReceivablesTabProps {
  todayStr: string;
  receivables: ReceivableRowDTO[];
  initialStatusFilter: string;
  businessContext: { companyName: string; phone: string; iban: string };
  onCollectPayment: (customerId: string) => void;
  onChanged: () => void;
}

function StatusBadge({ status }: { status: ReceivableRowDTO["status"] }) {
  if (status === "OVERDUE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--danger-ink)]">
        <AlertTriangle className="size-3.5" aria-hidden="true" />
        {RECEIVABLE_STATUS_LABELS[status]}
      </span>
    );
  }
  if (status === "PAID") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]">
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        {RECEIVABLE_STATUS_LABELS[status]}
      </span>
    );
  }
  if (status === "AT_HARVEST") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--info-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--info-ink)]">
        <Sprout className="size-3.5" aria-hidden="true" />
        {RECEIVABLE_STATUS_LABELS[status]}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">
      <Clock className="size-3.5" aria-hidden="true" />
      {RECEIVABLE_STATUS_LABELS[status]}
    </span>
  );
}

export function PaymentsReceivablesTab({
  todayStr,
  receivables,
  initialStatusFilter,
  businessContext,
  onCollectPayment,
  onChanged,
}: PaymentsReceivablesTabProps) {
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [dueModalRec, setDueModalRec] = useState<ReceivableRowDTO | null>(null);
  const [reminderRec, setReminderRec] = useState<ReceivableRowDTO | null>(null);
  const [newDueDate, setNewDueDate] = useState(todayStr);
  const [isPending, startTransition] = useTransition();

  const filtered = receivables.filter((r) => {
    if (statusFilter === "OPEN") return r.status !== "PAID";
    if (statusFilter === "OVERDUE") return r.status === "OVERDUE";
    if (statusFilter === "DUE_7_DAYS") {
      if (r.status === "PAID" || !r.dueDate) return false;
      const diff = diffDaysDateOnly(r.dueDate, todayStr);
      return diff >= 0 && diff <= 7;
    }
    if (statusFilter === "AT_HARVEST") return r.status === "AT_HARVEST";
    if (statusFilter === "PAID") return r.status === "PAID";
    return true;
  });

  function buildQuickWaHref(rec: ReceivableRowDTO): string {
    const key =
      rec.status === "OVERDUE" ? "PAYMENT_OVERDUE" : "PAYMENT_DUE_SOON";
    const msg = renderMessageTemplate(
      MESSAGE_TEMPLATE_META[key].defaultWhatsappBody,
      {
        Ad: rec.customerName,
        Tarih: formatDateTR(rec.operationDate),
        KalanTutar: formatMoneyTR(rec.remainingAmount),
        Vade: rec.dueDate ? formatDateTR(rec.dueDate) : "Hasatta",
        Firma: businessContext.companyName || "DROTAR",
        Telefon: businessContext.phone,
      },
      { paymentIban: businessContext.iban, includePaymentInfo: true },
    );
    return buildWhatsAppUrl(rec.customerPhone, msg);
  }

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
            ["DUE_7_DAYS", "Önümüzdeki 7 Gün"],
            ["AT_HARVEST", "Tarihsiz (Hasatta)"],
            ["PAID", "Tamamlanan"],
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
                  <th className="px-4 py-3">Müşteri / Telefon</th>
                  <th className="px-4 py-3">Vade</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3">Son Hatırlatma</th>
                  <th className="px-4 py-3 text-right">Toplam</th>
                  <th className="px-4 py-3 text-right">Ödenen</th>
                  <th className="px-4 py-3 text-right">Kalan</th>
                  <th className="px-4 py-3 text-right">İşlemler</th>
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
                        {formatPhoneTR(rec.customerPhone)} · {rec.fieldName} ·{" "}
                        {formatDateTR(rec.operationDate)}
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
                          Hasatta
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-[var(--text-muted)]">
                      {rec.lastReminderAt
                        ? formatDateTimeTR(rec.lastReminderAt)
                        : "—"}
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
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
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
                            <CalendarClock className="size-3.5" aria-hidden="true" />
                            <span>Vade</span>
                          </Button>
                        ) : null}
                        {rec.status !== "PAID" ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setReminderRec(rec)}
                            >
                              <Bell className="size-3.5" aria-hidden="true" />
                              <span>Hatırlat</span>
                            </Button>
                            <a
                              href={buildQuickWaHref(rec)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${rec.customerName} için WhatsApp'ta aç`}
                              className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
                            >
                              <MessageCircle className="size-3.5" aria-hidden="true" />
                              <span className="hidden xl:inline">WhatsApp</span>
                            </a>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => onCollectPayment(rec.customerId)}
                            >
                              Tahsilat
                            </Button>
                          </>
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

      <SendReminderDialog
        receivable={reminderRec}
        onClose={() => setReminderRec(null)}
        onSent={onChanged}
      />

      <Dialog
        open={Boolean(dueModalRec)}
        onOpenChange={(open) => !open && setDueModalRec(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Vade Tarihi Belirle</DialogTitle>
            <DialogDescription>
              {dueModalRec?.customerName} ({dueModalRec?.fieldName}) için hasatta
              ödeme alacağına kesin vade tarihi atayın.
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
