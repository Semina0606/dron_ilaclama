"use client";

import { useState, useTransition } from "react";
import { AlertTriangle, Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  changePasswordSchema,
  MIN_PASSWORD_LENGTH,
} from "@/lib/validators/auth";
import { changePasswordAction } from "@/server/actions/security.actions";

export function ChangePasswordCard() {
  const [isPending, startTransition] = useTransition();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      const next: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_form");
        next[key] = [...(next[key] ?? []), issue.message];
      }
      setFieldErrors(next);
      return;
    }

    startTransition(async () => {
      const result = await changePasswordAction(parsed.data);
      if (!result.ok) {
        setFormError(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Şifreniz güncellendi ve diğer tüm oturumlar kapatıldı.");
    });
  }

  return (
    <Card className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] ring-0">
      <CardHeader>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <div>
            <CardTitle className="text-lg font-semibold">Şifre Değiştir</CardTitle>
            <CardDescription>
              En az {MIN_PASSWORD_LENGTH} karakter kullanın. Şifre değiştiğinde
              diğer cihazlardaki tüm oturumlar otomatik kapatılır.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {formError ? (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger-ink)]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="sec-current-pwd" className="block text-sm font-medium">
              Mevcut şifre
            </label>
            <Input
              id="sec-current-pwd"
              type={showPasswords ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.currentPassword?.length)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldErrors.currentPassword?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">
                {fieldErrors.currentPassword[0]}
              </p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="sec-new-pwd" className="block text-sm font-medium">
                Yeni şifre
              </label>
              <Input
                id="sec-new-pwd"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.newPassword?.length)}
                className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
              />
              {fieldErrors.newPassword?.[0] ? (
                <p className="text-xs font-medium text-[var(--danger)]">
                  {fieldErrors.newPassword[0]}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="sec-confirm-pwd"
                className="block text-sm font-medium"
              >
                Yeni şifre (tekrar)
              </label>
              <Input
                id="sec-confirm-pwd"
                type={showPasswords ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.confirmPassword?.length)}
                className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
              />
              {fieldErrors.confirmPassword?.[0] ? (
                <p className="text-xs font-medium text-[var(--danger)]">
                  {fieldErrors.confirmPassword[0]}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex min-h-11 items-center gap-2 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {showPasswords ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
              <span>{showPasswords ? "Şifreleri gizle" : "Şifreleri göster"}</span>
            </button>

            <Button
              type="submit"
              disabled={isPending}
              className="h-11 rounded-xl px-5 text-sm font-semibold"
            >
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Güncelleniyor...</span>
                </>
              ) : (
                <span>Şifreyi Güncelle</span>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
