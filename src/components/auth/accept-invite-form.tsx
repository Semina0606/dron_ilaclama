"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { acceptPortalInviteAction } from "@/server/actions/portal-invite.actions";

export interface AcceptInviteFormProps {
  token: string;
  customerName: string;
  email: string;
}

export function AcceptInviteForm({
  token,
  customerName,
  email,
}: AcceptInviteFormProps) {
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [completed, setCompleted] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await acceptPortalInviteAction({
        token,
        password,
        passwordConfirm,
      });

      if (!result.ok) {
        setErrorMsg(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        toast.error(result.error.message);
        return;
      }

      setCompleted(true);
      toast.success("Portal hesabınız etkinleştirildi.");
    });
  }

  if (completed) {
    return (
      <div className="space-y-4 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-[var(--text)]">Hesabınız Hazır</h2>
        <p className="text-sm text-[var(--text-muted)]">
          Şifreniz belirlendi. <strong>{email}</strong> adresinizle Müşteri Portalına giriş
          yapabilirsiniz.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--primary)] px-6 text-sm font-semibold text-[var(--on-primary)]"
        >
          Giriş Yap
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-[var(--text)]">
          Müşteri Portalı Aktivasyonu
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Merhaba <strong>{customerName}</strong>, giriş yapacağınız e-posta{" "}
          <strong>{email}</strong> için en az 10 karakterli şifrenizi belirleyin.
        </p>
      </div>

      {errorMsg ? (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
        >
          {errorMsg}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="invite-password" className="block text-sm font-semibold text-[var(--text)]">
          Yeni Şifre (en az 10 karakter)
        </label>
        <Input
          id="invite-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={Boolean(fieldErrors.password)}
          disabled={isPending}
          required
        />
        {fieldErrors.password ? (
          <p className="text-xs font-medium text-[var(--danger-ink)]">
            {fieldErrors.password[0]}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="invite-password-confirm"
          className="block text-sm font-semibold text-[var(--text)]"
        >
          Şifre Tekrar
        </label>
        <Input
          id="invite-password-confirm"
          type="password"
          autoComplete="new-password"
          value={passwordConfirm}
          onChange={(e) => setPasswordConfirm(e.target.value)}
          aria-invalid={Boolean(fieldErrors.passwordConfirm)}
          disabled={isPending}
          required
        />
        {fieldErrors.passwordConfirm ? (
          <p className="text-xs font-medium text-[var(--danger-ink)]">
            {fieldErrors.passwordConfirm[0]}
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        <span>{isPending ? "Hesap oluşturuluyor..." : "Şifreyi Kaydet ve Etkinleştir"}</span>
      </Button>
    </form>
  );
}
