"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { forgotPasswordSchema } from "@/lib/validators/auth";
import { forgotPasswordAction } from "@/server/actions/auth.actions";

export function ForgotPasswordForm() {
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;

    setFieldError(null);
    setFormError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Geçerli bir e-posta girin.");
      return;
    }

    startTransition(async () => {
      const result = await forgotPasswordAction(parsed.data);
      if (!result.ok) {
        setFormError(result.error.message);
        return;
      }
      setSuccessMessage(result.data.message);
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight">Şifremi Unuttum</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Hesabınıza kayıtlı e-posta adresini girin. Tek kullanımlık ve 30
          dakika geçerli sıfırlama bağlantısı gönderelim.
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

      {successMessage ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-4 py-3 text-sm text-[var(--primary-ink)]"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p className="font-medium">{successMessage}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="forgot-email"
              className="block text-sm font-medium text-[var(--text)]"
            >
              E-posta adresi
            </label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="ornek@drotar.com.tr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending}
              aria-invalid={Boolean(fieldError)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldError ? (
              <p className="text-xs font-medium text-[var(--danger)]">
                {fieldError}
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
                <span>Gönderiliyor...</span>
              </>
            ) : (
              <span>Sıfırlama Bağlantısı Gönder</span>
            )}
          </Button>
        </form>
      )}

      <div className="pt-1">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--primary)] hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Giriş ekranına dön</span>
        </Link>
      </div>
    </div>
  );
}
