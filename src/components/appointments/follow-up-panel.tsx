"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  BellRing,
  CalendarPlus,
  CheckCircle2,
  MessageCircle,
  Send,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDateTR } from "@/lib/date";
import {
  sendFollowUpMessageAction,
  updateFollowUpStatusAction,
} from "@/server/actions/season-plan.actions";
import type { FollowUpRowDTO } from "@/server/services/season-followup.service";

export function FollowUpPanel({
  followUps: initialItems,
}: {
  followUps: FollowUpRowDTO[];
}) {
  const [items, setItems] = useState(initialItems);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const openItems = items.filter((i) => i.status === "OPEN");
  if (openItems.length === 0) return null;

  function handleStatus(id: string, status: "DONE" | "DISMISSED") {
    setBusyId(id);
    startTransition(async () => {
      const res = await updateFollowUpStatusAction({ id, status });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      toast.success(
        status === "DONE"
          ? "Takip tamamlandı olarak işaretlendi."
          : "Takip önerisi kapatıldı.",
      );
    });
  }

  function handleSendMessage(id: string, channel: "WHATSAPP_LINK" | "SMS") {
    setBusyId(id);
    startTransition(async () => {
      const res = await sendFollowUpMessageAction({ id, channel });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      if (res.data.whatsappUrl) {
        window.open(res.data.whatsappUrl, "_blank", "noopener,noreferrer");
        toast.success("WhatsApp onaylı mesajı hazırlandı.");
      } else {
        toast.success("Onaylı tekrar ilaçlama mesajı gönderildi.");
      }
      setItems((prev) =>
        prev.map((item) =>
          item.id === id
            ? { ...item, customerNotifiedAt: new Date().toISOString() }
            : item,
        ),
      );
    });
  }

  return (
    <section className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex items-center gap-2">
        <span className="inline-flex size-9 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
          <BellRing className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Tekrar İlaçlama Takipleri ({openItems.length})
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Vadesi gelen takiplerde müşteriye onaylı mesaj gönderin veya yeni
            randevu planlayın.
          </p>
        </div>
      </div>

      <div className="space-y-2.5">
        {openItems.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5"
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-[var(--text)]">
                  {item.customerName} · {item.fieldName} ({item.cropType})
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    item.isDueOrOverdue
                      ? "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
                      : "bg-[var(--info-soft)] text-[var(--info-ink)]"
                  }`}
                >
                  {formatDateTR(item.dueDate)}
                  {item.isDueOrOverdue ? " · Zamanı geldi" : ""}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)]">{item.reason}</p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-10"
                disabled={busyId === item.id}
                onClick={() => handleSendMessage(item.id, "WHATSAPP_LINK")}
              >
                <MessageCircle className="size-3.5" aria-hidden="true" />
                <span>WhatsApp</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-10"
                disabled={busyId === item.id}
                onClick={() => handleSendMessage(item.id, "SMS")}
              >
                <Send className="size-3.5" aria-hidden="true" />
                <span>SMS</span>
              </Button>
              <Link
                href={`/dashboard/appointments?new=1&customerId=${item.customerId}`}
                className="inline-flex min-h-10 items-center gap-1 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-ink)]"
              >
                <CalendarPlus className="size-3.5" aria-hidden="true" />
                <span>Randevu</span>
              </Link>
              <Button
                type="button"
                size="sm"
                variant="default"
                className="min-h-10"
                disabled={busyId === item.id}
                onClick={() => handleStatus(item.id, "DONE")}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>Tamam</span>
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={busyId === item.id}
                aria-label="Takibi yoksay"
                onClick={() => handleStatus(item.id, "DISMISSED")}
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
