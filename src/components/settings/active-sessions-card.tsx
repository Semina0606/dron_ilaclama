"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Laptop,
  Loader2,
  LogOut,
  Smartphone,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  revokeOtherSessionsAction,
  revokeSessionAction,
} from "@/server/actions/security.actions";
import type { ActiveSessionItem } from "@/server/services/security.service";

interface ActiveSessionsCardProps {
  sessions: ActiveSessionItem[];
}

function formatDateTimeTr(iso: string): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function summarizeDevice(userAgent: string | null): {
  label: string;
  isMobile: boolean;
} {
  if (!userAgent) {
    return { label: "Bilinmeyen cihaz", isMobile: false };
  }
  const lower = userAgent.toLowerCase();
  const isMobile = /mobile|android|iphone|ipad/.test(lower);
  const browser = lower.includes("edg")
    ? "Edge"
    : lower.includes("chrome")
      ? "Chrome"
      : lower.includes("firefox")
        ? "Firefox"
        : lower.includes("safari")
          ? "Safari"
          : "Tarayıcı";
  const os = lower.includes("windows")
    ? "Windows"
    : lower.includes("android")
      ? "Android"
      : lower.includes("iphone") || lower.includes("ipad")
        ? "iOS"
        : lower.includes("mac")
          ? "macOS"
          : lower.includes("linux")
            ? "Linux"
            : "Cihaz";
  return { label: `${browser} · ${os}`, isMobile };
}

export function ActiveSessionsCard({ sessions }: ActiveSessionsCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmOthersOpen, setConfirmOthersOpen] = useState(false);

  const otherSessionCount = sessions.filter((s) => !s.isCurrent).length;

  function handleRevokeOne(sessionId: string) {
    if (isPending) return;
    startTransition(async () => {
      const result = await revokeSessionAction({ sessionId });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Oturum sonlandırıldı.");
      router.refresh();
    });
  }

  function handleRevokeOthers() {
    if (isPending) return;
    startTransition(async () => {
      const result = await revokeOtherSessionsAction({});
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setConfirmOthersOpen(false);
      toast.success(
        `${result.data.revokedCount} diğer oturum başarıyla kapatıldı.`,
      );
      router.refresh();
    });
  }

  return (
    <Card className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] ring-0">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-lg font-semibold">
              Aktif Oturumlar
            </CardTitle>
            <CardDescription>
              Hesabınızın açık olduğu cihazlar ve son kullanım zamanları.
            </CardDescription>
          </div>

          {otherSessionCount > 0 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOthersOpen(true)}
              disabled={isPending}
              className="h-11 gap-2 rounded-xl px-4 text-sm font-medium"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span>Diğerlerini Kapat ({otherSessionCount})</span>
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent>
        {sessions.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">
            Aktif oturum bulunamadı.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {sessions.map((session) => {
              const device = summarizeDevice(session.userAgent);
              const Icon = device.isMobile ? Smartphone : Laptop;
              return (
                <li
                  key={session.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)] text-[var(--text-muted)]">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold">{device.label}</p>
                        {session.isCurrent ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]">
                            <CheckCircle2
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>Bu cihaz</span>
                          </span>
                        ) : null}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        IP: {session.ipAddress ?? "Bilinmiyor"} · Son kullanım:{" "}
                        <span className="tabular-nums">
                          {formatDateTimeTr(session.updatedAt)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {!session.isCurrent ? (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => handleRevokeOne(session.id)}
                      disabled={isPending}
                      className="h-11 rounded-xl px-3 text-sm text-[var(--danger)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-ink)]"
                    >
                      Kapat
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        <Dialog open={confirmOthersOpen} onOpenChange={setConfirmOthersOpen}>
          <DialogContent className="rounded-[var(--radius-card)] sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Diğer tüm oturumlar kapatılsın mı?</DialogTitle>
              <DialogDescription>
                Bu cihaz hariç açık olan {otherSessionCount} oturum derhal
                sonlandırılacaktır.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOthersOpen(false)}
                disabled={isPending}
                className="h-11 rounded-xl"
              >
                Vazgeç
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleRevokeOthers}
                disabled={isPending}
                className="h-11 rounded-xl"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Diğerlerini Kapat</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
