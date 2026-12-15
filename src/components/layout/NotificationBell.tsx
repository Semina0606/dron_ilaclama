"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCheck,
  CreditCard,
  Info,
  Loader2,
  Package,
  Smartphone,
  Wind,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateTimeTR } from "@/lib/date";
import {
  listMyInAppNotificationsAction,
  markAllInAppNotificationsReadAction,
  markInAppNotificationReadAction,
} from "@/server/actions/notification.actions";
import type { InAppNotificationDTO } from "@/server/services/in-app-notification.service";

interface NotificationBellProps {
  initialItems: InAppNotificationDTO[];
  initialUnreadCount: number;
}

function TypeIcon({ type }: { type: InAppNotificationDTO["type"] }) {
  switch (type) {
    case "APPOINTMENT_REQUEST":
    case "APPOINTMENT_STATUS":
      return (
        <CalendarClock
          className="size-4 shrink-0 text-[var(--primary)]"
          aria-hidden="true"
        />
      );
    case "PAYMENT_OVERDUE":
      return (
        <AlertTriangle
          className="size-4 shrink-0 text-[var(--danger-ink)]"
          aria-hidden="true"
        />
      );
    case "CHECK_DUE":
      return (
        <CreditCard
          className="size-4 shrink-0 text-[var(--accent-ink)]"
          aria-hidden="true"
        />
      );
    case "LOW_STOCK":
      return (
        <Package
          className="size-4 shrink-0 text-[var(--accent-ink)]"
          aria-hidden="true"
        />
      );
    case "MAINTENANCE_DUE":
      return (
        <Wrench
          className="size-4 shrink-0 text-[var(--info-ink)]"
          aria-hidden="true"
        />
      );
    case "WEATHER_ALERT":
      return (
        <Wind
          className="size-4 shrink-0 text-[var(--danger-ink)]"
          aria-hidden="true"
        />
      );
    case "FOLLOW_UP_DUE":
      return (
        <CalendarClock
          className="size-4 shrink-0 text-[var(--accent-ink)]"
          aria-hidden="true"
        />
      );
    case "SMS_ERROR":
      return (
        <Smartphone
          className="size-4 shrink-0 text-[var(--danger-ink)]"
          aria-hidden="true"
        />
      );
    default:
      return (
        <Info
          className="size-4 shrink-0 text-[var(--text-muted)]"
          aria-hidden="true"
        />
      );
  }
}

export function NotificationBell({
  initialItems,
  initialUnreadCount,
}: NotificationBellProps) {
  const router = useRouter();
  const [items, setItems] = useState<InAppNotificationDTO[]>(initialItems);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);
    if (nextOpen) {
      startTransition(async () => {
        const res = await listMyInAppNotificationsAction();
        if (res.ok) {
          setItems(res.data.items);
          setUnreadCount(res.data.unreadCount);
        }
      });
    }
  }

  function handleItemClick(item: InAppNotificationDTO) {
    setOpen(false);
    if (!item.readAt) {
      setItems((prev) =>
        prev.map((n) =>
          n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n,
        ),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      markInAppNotificationReadAction({ notificationId: item.id }).catch(
        () => undefined,
      );
    }
    router.push(item.href);
  }

  function handleMarkAllRead() {
    startTransition(async () => {
      const res = await markAllInAppNotificationsReadAction();
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      const nowIso = new Date().toISOString();
      setItems((prev) =>
        prev.map((n) => (n.readAt ? n : { ...n, readAt: nowIso })),
      );
      setUnreadCount(0);
    });
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        aria-label={
          unreadCount > 0
            ? `Bildirimler (${unreadCount} okunmamış)`
            : "Bildirimler"
        }
        className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[var(--surface-2)] text-[var(--text)] transition-colors hover:bg-[var(--border)]/60"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span className="absolute -top-1 -right-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold leading-5 text-white tabular-nums">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-80 rounded-[16px] p-2 sm:w-96"
      >
        <div className="flex items-center justify-between px-2 py-1.5">
          <DropdownMenuLabel className="p-0 text-sm font-bold text-[var(--text)]">
            Bildirimler
          </DropdownMenuLabel>
          {unreadCount > 0 ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleMarkAllRead}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
            >
              {isPending ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="size-3.5" aria-hidden="true" />
              )}
              <span>Tümünü okundu yap</span>
            </button>
          ) : null}
        </div>
        <DropdownMenuSeparator />

        {items.length === 0 ? (
          <div className="px-3 py-8 text-center text-sm text-[var(--text-muted)]">
            Henüz yeni bildiriminiz yok.
          </div>
        ) : (
          <div className="max-h-96 space-y-1 overflow-y-auto py-1">
            {items.map((item) => {
              const unread = !item.readAt;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={
                    unread
                      ? "flex w-full items-start gap-2.5 rounded-xl bg-[var(--primary-soft)]/55 px-2.5 py-2.5 text-left transition-colors hover:bg-[var(--primary-soft)]"
                      : "flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-[var(--surface-2)]"
                  }
                >
                  <div className="mt-0.5">
                    <TypeIcon type={item.type} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-bold text-[var(--text)]">
                        {item.title}
                      </p>
                      {unread ? (
                        <span
                          aria-label="Okunmadı"
                          className="size-2 shrink-0 rounded-full bg-[var(--primary)]"
                        />
                      ) : null}
                    </div>
                    {item.body ? (
                      <p className="mt-0.5 line-clamp-2 text-xs text-[var(--text-muted)]">
                        {item.body}
                      </p>
                    ) : null}
                    <p className="mt-1 text-[11px] text-[var(--text-muted)] tabular-nums">
                      {formatDateTimeTR(item.createdAt)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
