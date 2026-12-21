"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  Smartphone,
} from "lucide-react";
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
import { formatMoneyTR, formatPhoneTR } from "@/lib/format";
import {
  buildWhatsAppUrl,
  calculateSmsMetrics,
  type NotificationChannelKey,
} from "@/lib/notification-templates";
import {
  previewPaymentReminderAction,
  sendManualReminderAction,
} from "@/server/actions/notification.actions";
import type { ReceivableRowDTO } from "@/server/services/finance-query.service";

type PaymentTemplateKey =
  | "PAYMENT_DUE_SOON"
  | "PAYMENT_DUE_TODAY"
  | "PAYMENT_OVERDUE";

interface SendReminderDialogProps {
  receivable: ReceivableRowDTO | null;
  onClose: () => void;
  onSent: () => void;
}

export function SendReminderDialog({
  receivable,
  onClose,
  onSent,
}: SendReminderDialogProps) {
  return (
    <Dialog open={Boolean(receivable)} onOpenChange={(open) => !open && onClose()}>
      {receivable ? (
        <SendReminderDialogInner
          key={receivable.id}
          receivable={receivable}
          onClose={onClose}
          onSent={onSent}
        />
      ) : null}
    </Dialog>
  );
}

function SendReminderDialogInner({
  receivable,
  onClose,
  onSent,
}: {
  receivable: ReceivableRowDTO;
  onClose: () => void;
  onSent: () => void;
}) {
  const [channel, setChannel] = useState<NotificationChannelKey>("SMS");
  const [templateKey, setTemplateKey] = useState<PaymentTemplateKey>(
    receivable.status === "OVERDUE" ? "PAYMENT_OVERDUE" : "PAYMENT_DUE_SOON",
  );
  const [message, setMessage] = useState("");
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [isPending, startTransition] = useTransition();

  const currentKey = `${receivable.id}:${channel}:${templateKey}`;
  const loadingPreview = loadedKey !== currentKey;

  useEffect(() => {
    let cancelled = false;
    previewPaymentReminderAction({
      receivableId: receivable.id,
      channel,
      templateKey,
    }).then((res) => {
      if (cancelled) return;
      setLoadedKey(`${receivable.id}:${channel}:${templateKey}`);
      if (res.ok) {
        setMessage(res.data.message);
      } else {
        toast.error(res.error.message);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [receivable.id, channel, templateKey]);

  const smsMetrics = useMemo(() => calculateSmsMetrics(message), [message]);
  const emailMissing = channel === "EMAIL" && !receivable.customerEmail;

  function handleSend() {
    startTransition(async () => {
      const res = await sendManualReminderAction({
        receivableId: receivable.id,
        channel,
        templateKey,
        customMessage: message,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      if (res.data.status === "FAILED") {
        toast.error(res.data.error ?? "Bildirim gönderimi başarısız oldu.");
        onSent();
        return;
      }
      if (channel === "WHATSAPP_LINK") {
        const url =
          res.data.whatsappUrl ??
          buildWhatsAppUrl(receivable.customerPhone, message);
        window.open(url, "_blank", "noopener,noreferrer");
        toast.success("WhatsApp mesajı hazırlandı ve kaydedildi.");
      } else {
        toast.success(
          channel === "SMS"
            ? "SMS hatırlatması gönderildi."
            : "E-posta hatırlatması gönderildi.",
        );
      }
      onSent();
      onClose();
    });
  }

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>Ödeme Hatırlatması Gönder</DialogTitle>
        <DialogDescription>
          {receivable.customerName} · {formatPhoneTR(receivable.customerPhone)} ·
          Kalan: <strong>{formatMoneyTR(receivable.remainingAmount)}</strong>
        </DialogDescription>
      </DialogHeader>

      {receivable.reminderOptOut ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-ink)]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Bu müşteri otomatik hatırlatmalardan çıkmış (opt-out). Yalnızca
              gerekliyse manuel gönderim yapın.
            </span>
          </div>
        ) : null}

        <div className="space-y-4">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[var(--text)]">Gönderim Kanalı</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: "SMS", label: "SMS", icon: Smartphone },
                  { key: "EMAIL", label: "E-posta", icon: Mail },
                  { key: "WHATSAPP_LINK", label: "WhatsApp", icon: MessageCircle },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = channel === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setChannel(item.key)}
                    className={
                      active
                        ? "flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--primary)] bg-[var(--primary-soft)] px-3 text-sm font-semibold text-[var(--primary-ink)]"
                        : "flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-2)]"
                    }
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            {emailMissing ? (
              <p className="text-xs font-medium text-[var(--danger-ink)]">
                Bu müşterinin kayıtlı e-posta adresi bulunmuyor.
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reminderTemplateSelect" className="text-xs font-semibold text-[var(--text)]">Şablon</label>
            <select
              id="reminderTemplateSelect"
              value={templateKey}
              onChange={(e) =>
                setTemplateKey(e.target.value as PaymentTemplateKey)
              }
              className="flex min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
            >
              <option value="PAYMENT_DUE_SOON">Vade Yaklaşıyor</option>
              <option value="PAYMENT_DUE_TODAY">Vade Günü</option>
              <option value="PAYMENT_OVERDUE">Gecikmiş Ödeme</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="reminderPreviewBody" className="text-xs font-semibold text-[var(--text)]">Mesaj Önizleme</label>
              {loadingPreview ? (
                <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                  Hazırlanıyor…
                </span>
              ) : null}
            </div>
            <textarea
              id="reminderPreviewBody"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)] focus:border-[var(--primary)] focus:outline-none"
            />
            {channel === "SMS" ? (
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                {smsMetrics.charCount} karakter · {smsMetrics.segments} SMS
                segmenti ({smsMetrics.encoding})
              </p>
            ) : null}
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Vazgeç
          </Button>
          <Button
            type="button"
            disabled={
              isPending ||
              loadingPreview ||
              emailMissing ||
              message.trim().length < 5
            }
            onClick={handleSend}
          >
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : channel === "WHATSAPP_LINK" ? (
              <ExternalLink className="size-4" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            <span>
              {channel === "WHATSAPP_LINK"
                ? "WhatsApp'ta Aç & Kaydet"
                : "Onayla ve Gönder"}
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
  );
}
