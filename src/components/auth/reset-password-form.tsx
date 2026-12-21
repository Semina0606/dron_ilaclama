"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  MIN_PASSWORD_LENGTH,
  resetPasswordSchema,
} from "@/lib/validators/auth";
import { resetPasswordAction } from "@/server/actions/auth.actions";

interface ResetPasswordFormProps {
  token: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const [isPending, startTransition] = useTransition();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setFieldErrors({});
    setFormError(null);

    const parsed = resetPasswordSchema.safeParse({
      token,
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
      const result = await resetPasswordAction(parsed.data);
      if (!result.ok) {
        setFormError(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setDone(true);
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight">Yeni Şifre Belirle</h1>
        <p className="text-sm text-[var(--text-muted)]">
          En az {MIN_PASSWORD_LENGTH} karakterden oluşan güçlü bir şifre seçin.
          Şifre değiştiğinde tüm eski oturumlarınız kapatılır.
        </p>
      </div>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger-ink)]"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="font-medium">{formError}</p>
        </div>
      ) : null}

      {done ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-4 py-3 text-sm text-[var(--primary-ink)]"
          >
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p className="font-medium">
              Şifreniz güncellendi. Yeni şifrenizle giriş yapabilirsiniz.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-[var(--primary)] px-4 text-base font-semibold text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
          >
            Giriş Yap
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="reset-new-password"
              className="block text-sm font-medium"
            >
              Yeni şifre
            </label>
            <div className="relative">
              <Input
                id="reset-new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isPending}
                aria-invalid={Boolean(fieldErrors.newPassword?.length)}
                className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] pr-12 pl-3.5 text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                className="absolute top-0 right-0 flex size-11 items-center justify-center text-[var(--text-muted)]"
              >
                {showPassword ? (
                  <EyeOff className="size-5" aria-hidden="true" />
                ) : (
                  <Eye className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.newPassword?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">
                {fieldErrors.newPassword[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-confirm-password"
              className="block text-sm font-medium"
            >
              Yeni şifre (tekrar)
            </label>
            <Input
              id="reset-confirm-password"
              type={showPassword ? "text" : "password"}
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

          <Button
            type="submit"
            disabled={isPending}
            className="h-12 w-full rounded-xl text-base font-semibold"
          >
            {isPending ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                <span>Kaydediliyor...</span>
              </>
            ) : (
              <span>Şifremi Güncelle</span>
            )}
          </Button>
        </form>
      )}
    </div>
  );
}
