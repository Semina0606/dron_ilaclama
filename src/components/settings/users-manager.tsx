"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  ShieldCheck,
  UserCheck,
  UserX,
  XCircle,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  toggleUserActiveAction,
  updateUserRoleAction,
} from "@/server/actions/users.actions";
import type { Role } from "@/server/dal/guards";
import type { ManagedUserRow } from "@/server/services/user-management.service";

interface UsersManagerProps {
  users: ManagedUserRow[];
  currentUserId: string;
}

const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Yönetici",
  OPERATOR: "Operatör",
  CUSTOMER: "Müşteri",
};

export function UsersManager({ users, currentUserId }: UsersManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmTarget, setConfirmTarget] = useState<ManagedUserRow | null>(
    null,
  );

  function handleRoleChange(userId: string, nextRole: Role) {
    if (isPending) return;
    startTransition(async () => {
      const result = await updateUserRoleAction({ userId, role: nextRole });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Kullanıcı rolü güncellendi.");
      router.refresh();
    });
  }

  function handleConfirmToggle() {
    if (!confirmTarget || isPending) return;
    const target = confirmTarget;
    const nextActive = !target.isActive;

    startTransition(async () => {
      const result = await toggleUserActiveAction({
        userId: target.id,
        isActive: nextActive,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setConfirmTarget(null);
      toast.success(
        nextActive
          ? "Kullanıcı yeniden etkinleştirildi."
          : "Kullanıcı pasifleştirildi ve açık oturumları kapatıldı.",
      );
      router.refresh();
    });
  }

  if (users.length === 0) {
    return (
      <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow)]">
        <p className="text-sm text-[var(--text-muted)]">
          Henüz kullanıcı kaydı bulunmuyor.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Masaüstü tablo */}
      <div className="hidden overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/70 text-xs font-semibold text-[var(--text-muted)]">
            <tr>
              <th className="px-4 py-3.5">Kullanıcı</th>
              <th className="px-4 py-3.5">Rol</th>
              <th className="px-4 py-3.5">Durum</th>
              <th className="px-4 py-3.5">2FA</th>
              <th className="px-4 py-3.5 text-right">İşlem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {users.map((item) => {
              const isSelf = item.id === currentUserId;
              return (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-[var(--surface-2)]/60"
                >
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-[var(--text)]">
                      {item.name} {isSelf ? "(Siz)" : ""}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {item.email}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <Select
                      value={item.role}
                      disabled={isPending || isSelf}
                      onValueChange={(value) => {
                        if (
                          value === "ADMIN" ||
                          value === "OPERATOR" ||
                          value === "CUSTOMER"
                        ) {
                          handleRoleChange(item.id, value);
                        }
                      }}
                    >
                      <SelectTrigger className="h-10 w-36 rounded-xl border-[var(--control-border)] text-sm">
                        <SelectValue>{ROLE_LABELS[item.role]}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ADMIN">Yönetici</SelectItem>
                        <SelectItem value="OPERATOR">Operatör</SelectItem>
                        <SelectItem value="CUSTOMER">Müşteri</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-3.5">
                    {item.isActive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary-ink)]">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        <span>Aktif</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--danger-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--danger-ink)]">
                        <XCircle className="size-3.5" aria-hidden="true" />
                        <span>Pasif</span>
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {item.twoFactorEnabled ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary-ink)]">
                        <ShieldCheck className="size-4" aria-hidden="true" />
                        <span>Etkin</span>
                      </span>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">
                        Kapalı
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    {!isSelf ? (
                      <Button
                        type="button"
                        variant={item.isActive ? "destructive" : "outline"}
                        disabled={isPending}
                        onClick={() => setConfirmTarget(item)}
                        className="h-10 gap-1.5 rounded-xl px-3 text-xs font-semibold"
                      >
                        {item.isActive ? (
                          <>
                            <UserX className="size-3.5" aria-hidden="true" />
                            <span>Pasifleştir</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="size-3.5" aria-hidden="true" />
                            <span>Etkinleştir</span>
                          </>
                        )}
                      </Button>
                    ) : (
                      <span className="text-xs text-[var(--text-muted)]">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobil kart görünümü (<768px, 360px uyumlu) */}
      <div className="space-y-3 md:hidden">
        {users.map((item) => {
          const isSelf = item.id === currentUserId;
          return (
            <div
              key={item.id}
              className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {item.name} {isSelf ? "(Siz)" : ""}
                  </p>
                  <p className="truncate text-xs text-[var(--text-muted)]">
                    {item.email}
                  </p>
                </div>
                {item.isActive ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--primary-ink)]">
                    <CheckCircle2 className="size-3" aria-hidden="true" />
                    <span>Aktif</span>
                  </span>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--danger-ink)]">
                    <XCircle className="size-3" aria-hidden="true" />
                    <span>Pasif</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Select
                  value={item.role}
                  disabled={isPending || isSelf}
                  onValueChange={(value) => {
                    if (
                      value === "ADMIN" ||
                      value === "OPERATOR" ||
                      value === "CUSTOMER"
                    ) {
                      handleRoleChange(item.id, value);
                    }
                  }}
                >
                  <SelectTrigger className="h-11 w-36 rounded-xl border-[var(--control-border)] text-sm">
                    <SelectValue>{ROLE_LABELS[item.role]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Yönetici</SelectItem>
                    <SelectItem value="OPERATOR">Operatör</SelectItem>
                    <SelectItem value="CUSTOMER">Müşteri</SelectItem>
                  </SelectContent>
                </Select>

                {!isSelf ? (
                  <Button
                    type="button"
                    variant={item.isActive ? "destructive" : "outline"}
                    disabled={isPending}
                    onClick={() => setConfirmTarget(item)}
                    className="h-11 rounded-xl px-3.5 text-sm font-semibold"
                  >
                    {item.isActive ? "Pasifleştir" : "Etkinleştir"}
                  </Button>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open) setConfirmTarget(null);
        }}
      >
        <DialogContent className="rounded-[var(--radius-card)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmTarget?.isActive
                ? "Kullanıcı pasifleştirilsin mi?"
                : "Kullanıcı yeniden etkinleştirilsin mi?"}
            </DialogTitle>
            <DialogDescription>
              {confirmTarget?.isActive
                ? `${confirmTarget.name} hesabının tüm aktif oturumları kapatılacak ve giriş yapamayacaktır.`
                : `${confirmTarget?.name} hesabı yeniden sisteme giriş yapabilecektir.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmTarget(null)}
              disabled={isPending}
              className="h-11 rounded-xl"
            >
              Vazgeç
            </Button>
            <Button
              type="button"
              variant={confirmTarget?.isActive ? "destructive" : "default"}
              onClick={handleConfirmToggle}
              disabled={isPending}
              className="h-11 rounded-xl"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>
                {confirmTarget?.isActive ? "Pasifleştir" : "Etkinleştir"}
              </span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
