"use client";

import { useState, useTransition } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Smartphone,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { formatDateTimeTR } from "@/lib/date";
import {
  MESSAGE_TEMPLATE_META,
  type NotificationChannelKey,
} from "@/lib/notification-templates";
import {
  listNotificationLogsAction,
  retryNotificationAction,
} from "@/server/actions/notification.actions";
import type { NotificationLogRowDTO } from "@/server/services/notification.service";

interface PaymentsNotificationHistoryTabProps {
  initialData: {
    items: NotificationLogRowDTO[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

const CHANNEL_LABELS: Record<NotificationChannelKey, string> = {
  SMS: "SMS",
  EMAIL: "E-posta",
  WHATSAPP_LINK: "WhatsApp",
};

export function PaymentsNotificationHistoryTab({
  initialData,
}: PaymentsNotificationHistoryTabProps) {
  const [data, setData] = useState(initialData);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "SENT" | "FAILED" | "SKIPPED"
  >("ALL");
  const [channelFilter, setChannelFilter] = useState<
    "ALL" | "SMS" | "EMAIL" | "WHATSAPP_LINK"
  >("ALL");
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function loadPage(
    nextPage: number,
    nextStatus = statusFilter,
    nextChannel = channelFilter,
  ) {
    startTransition(async () => {
      const res = await listNotificationLogsAction({
        page: nextPage,
        pageSize: data.pageSize,
        status: nextStatus,
        channel: nextChannel,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setData(res.data);
    });
  }

  function handleRetry(logId: string) {
    setRetryingId(logId);
    startTransition(async () => {
      const res = await retryNotificationAction({ logId });
      setRetryingId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      if (res.data.status === "SENT") {
        toast.success("Bildirim başarıyla yeniden gönderildi.");
      } else {
        toast.error(res.data.error ?? "Tekrar deneme başarısız oldu.");
      }
      loadPage(data.page);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["ALL", "Tümü"],
              ["SENT", "Gönderildi"],
              ["FAILED", "Başarısız"],
              ["SKIPPED", "Atlandı"],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={statusFilter === key ? "default" : "outline"}
              onClick={() => {
                setStatusFilter(key);
                loadPage(1, key, channelFilter);
              }}
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ["ALL", "Tüm Kanallar"],
              ["SMS", "SMS"],
              ["EMAIL", "E-posta"],
              ["WHATSAPP_LINK", "WhatsApp"],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={channelFilter === key ? "secondary" : "outline"}
              onClick={() => {
                setChannelFilter(key);
                loadPage(1, statusFilter, key);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="Bildirim geçmişi kaydı yok"
          description="Gönderilen SMS, e-posta ve WhatsApp hatırlatmaları burada listelenir."
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3">Tarih</th>
                  <th className="px-4 py-3">Kime</th>
                  <th className="px-4 py-3">Kanal / Şablon</th>
                  <th className="px-4 py-3">Mesaj</th>
                  <th className="px-4 py-3">Durum</th>
                  <th className="px-4 py-3 text-right">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.items.map((log) => (
                  <tr key={log.id} className="hover:bg-[var(--surface-2)]/50">
                    <td className="px-4 py-3 text-xs whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                      {formatDateTimeTR(log.sentAt ?? log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--text)]">
                        {log.customerName ?? "Müşteri"}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {log.recipientMasked}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text)]">
                        {log.channel === "SMS" ? (
                          <Smartphone className="size-3.5" aria-hidden="true" />
                        ) : log.channel === "EMAIL" ? (
                          <Mail className="size-3.5" aria-hidden="true" />
                        ) : (
                          <MessageCircle
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        )}
                        {CHANNEL_LABELS[log.channel]}
                      </span>
                      <p className="text-xs text-[var(--text-muted)]">
                        {MESSAGE_TEMPLATE_META[log.template]?.label ??
                          log.template}
                      </p>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs text-[var(--text)]">
                      <p className="line-clamp-2 whitespace-pre-line">
                        {log.messagePreview || "—"}
                      </p>
                      {log.error ? (
                        <p className="mt-1 text-[var(--danger-ink)]">
                          {log.error}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {log.status === "SENT" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Gönderildi
                        </span>
                      ) : log.status === "FAILED" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--danger-ink)]">
                          <XCircle className="size-3.5" aria-hidden="true" />
                          Başarısız ({log.attempts})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                          <Clock className="size-3.5" aria-hidden="true" />
                          Atlandı
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {log.status === "FAILED" &&
                      log.channel !== "WHATSAPP_LINK" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isPending && retryingId === log.id}
                          onClick={() => handleRetry(log.id)}
                        >
                          {isPending && retryingId === log.id ? (
                            <Loader2
                              className="size-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <RefreshCw
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          )}
                          <span>Tekrar Dene</span>
                        </Button>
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

          {data.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--text-muted)]">
              <span>
                Toplam {data.total} kayıt · Sayfa {data.page} / {data.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending || data.page <= 1}
                  onClick={() => loadPage(data.page - 1)}
                >
                  Önceki
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending || data.page >= data.totalPages}
                  onClick={() => loadPage(data.page + 1)}
                >
                  Sonraki
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
