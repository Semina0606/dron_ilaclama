"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginSchema, verifyTwoFactorSchema } from "@/lib/validators/auth";
import {
  loginAction,
  verifyTwoFactorAction,
} from "@/server/actions/auth.actions";

interface LoginFormProps {
  nextPath?: string;
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function resolveSafeRedirect(
  defaultTarget: string,
  nextPath?: string,
): string {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return defaultTarget;
  }
  if (defaultTarget === "/portal" && nextPath.startsWith("/portal")) {
    return nextPath;
  }
  if (defaultTarget === "/dashboard" && nextPath.startsWith("/dashboard")) {
    return nextPath;
  }
  return defaultTarget;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [step, setStep] = useState<"credentials" | "two-factor">("credentials");
  const [selectedPortal, setSelectedPortal] = useState<"CUSTOMER" | "ADMIN">("CUSTOMER");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [code, setCode] = useState("");
  const [useBackupCode, setUseBackupCode] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  function handleCredentialsSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || cooldownSec > 0) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "_form");
        nextErrors[key] = [...(nextErrors[key] ?? []), issue.message];
      }
      setFieldErrors(nextErrors);
      return;
    }

    startTransition(async () => {
      const result = await loginAction(parsed.data);
      if (!result.ok) {
        setPassword("");
        setFormError(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        if (result.error.retryAfterSec && result.error.retryAfterSec > 0) {
          setCooldownSec(result.error.retryAfterSec);
        }
        return;
      }

      if (result.data.requiresTwoFactor) {
        setPassword("");
        setCode("");
        setStep("two-factor");
        return;
      }

      const target = resolveSafeRedirect(
        result.data.redirectTo ?? "/dashboard",
        nextPath,
      );
      router.replace(target);
      router.refresh();
    });
  }

  function handleTwoFactorSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || cooldownSec > 0) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = verifyTwoFactorSchema.safeParse({
      code,
      isBackupCode: useBackupCode,
    });
    if (!parsed.success) {
      setFieldErrors({
        code: parsed.error.issues.map((i) => i.message),
      });
      return;
    }

    startTransition(async () => {
      const result = await verifyTwoFactorAction(parsed.data);
      if (!result.ok) {
        setCode("");
        setFormError(result.error.message);
        if (result.error.retryAfterSec && result.error.retryAfterSec > 0) {
          setCooldownSec(result.error.retryAfterSec);
        }
        return;
      }

      const target = resolveSafeRedirect(result.data.redirectTo, nextPath);
      router.replace(target);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text)]">
          {step === "credentials" ? "Hoş geldiniz" : "İki Adımlı Doğrulama"}
        </h2>
        <p className="text-sm text-[var(--text-muted)]">
          {step === "credentials"
            ? "DROTAR hesabınızla devam etmek için bilgilerinizi girin."
            : useBackupCode
              ? "Tek kullanımlık yedek kodlarınızdan birini girin."
              : "Kimlik doğrulama uygulamanızdaki 6 haneli kodu girin."}
        </p>
      </div>

      {formError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger-ink)]"
        >
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-medium">{formError}</p>
            {cooldownSec > 0 ? (
              <p className="tabular-nums text-xs">
                Kalan bekleme süresi: {formatCountdown(cooldownSec)}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {step === "credentials" ? (
        <form
          onSubmit={handleCredentialsSubmit}
          noValidate
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-2)] p-1" role="tablist" aria-label="Giriş türü seçimi">
            <button
              type="button"
              role="tab"
              aria-selected={selectedPortal === "CUSTOMER"}
              onClick={() => setSelectedPortal("CUSTOMER")}
              className={`flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
                selectedPortal === "CUSTOMER"
                  ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <User className="size-4" aria-hidden="true" />
              <span>Müşteri</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedPortal === "ADMIN"}
              onClick={() => setSelectedPortal("ADMIN")}
              className={`flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
                selectedPortal === "ADMIN"
                  ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
                  : "text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <Building2 className="size-4" aria-hidden="true" />
              <span>Yönetici</span>
            </button>
          </div>
          <p className="text-center text-xs text-[var(--text-muted)]">
            {selectedPortal === "ADMIN"
              ? "İlaçlama şirketi yöneticileri ve operatörler için yönetim paneli."
              : "Randevu ve ödeme takibi için müşteri portalı."}
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-[var(--text)]"
            >
              E-posta adresi
            </label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="ornek@drotar.com.tr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isPending || cooldownSec > 0}
              aria-invalid={Boolean(fieldErrors.email?.length)}
              aria-describedby={
                fieldErrors.email?.length ? "login-email-error" : undefined
              }
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldErrors.email?.[0] ? (
              <p
                id="login-email-error"
                className="text-xs font-medium text-[var(--danger)]"
              >
                {fieldErrors.email[0]}
              </p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[var(--text)]"
              >
                Şifre
              </label>
              <Link
                href="/sifremi-unuttum"
                className="text-xs font-medium text-[var(--primary)] underline-offset-4 hover:underline"
              >
                Şifremi unuttum
              </Link>
            </div>
            <div className="relative">
              <Input
                id="login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending || cooldownSec > 0}
                aria-invalid={Boolean(fieldErrors.password?.length)}
                aria-describedby={
                  fieldErrors.password?.length
                    ? "login-password-error"
                    : undefined
                }
                className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] pr-12 pl-3.5 text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                aria-pressed={showPassword}
                className="absolute top-0 right-0 flex size-11 items-center justify-center rounded-r-xl text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
              >
                {showPassword ? (
                  <EyeOff className="size-5" aria-hidden="true" />
                ) : (
                  <Eye className="size-5" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password?.[0] ? (
              <p
                id="login-password-error"
                className="text-xs font-medium text-[var(--danger)]"
              >
                {fieldErrors.password[0]}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            disabled={isPending || cooldownSec > 0}
            className="h-12 w-full rounded-xl text-base font-semibold active:scale-[0.98]"
          >
            {isPending ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                <span>Giriş yapılıyor...</span>
              </>
            ) : cooldownSec > 0 ? (
              <span>Tekrar deneyin ({formatCountdown(cooldownSec)})</span>
            ) : (
              <span>Giriş Yap</span>
            )}
          </Button>

          <p className="pt-1 text-center text-sm text-[var(--text-muted)]">
            Hesabınız yok mu?{" "}
            <Link
              href={selectedPortal === "ADMIN" ? "/kayit?tip=yonetici" : "/kayit?tip=musteri"}
              className="font-semibold text-[var(--primary)] underline-offset-4 hover:underline"
            >
              {selectedPortal === "ADMIN" ? "Şirket hesabı oluştur" : "Müşteri hesabı oluştur"}
            </Link>
          </p>
        </form>
      ) : (
        <form onSubmit={handleTwoFactorSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="two-factor-code"
              className="block text-sm font-medium text-[var(--text)]"
            >
              {useBackupCode ? "Yedek kod" : "6 haneli doğrulama kodu"}
            </label>
            <Input
              id="two-factor-code"
              name="code"
              type="text"
              inputMode={useBackupCode ? "text" : "numeric"}
              autoComplete="one-time-code"
              placeholder={useBackupCode ? "xxxxx-xxxxx" : "000000"}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={isPending || cooldownSec > 0}
              aria-invalid={Boolean(fieldErrors.code?.length)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-center font-mono text-lg tracking-widest"
            />
            {fieldErrors.code?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">
                {fieldErrors.code[0]}
              </p>
            ) : null}
          </div>

          <Button
            type="submit"
            disabled={isPending || cooldownSec > 0}
            className="h-12 w-full rounded-xl text-base font-semibold active:scale-[0.98]"
          >
            {isPending ? (
              <>
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                <span>Doğrulanıyor...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="size-5" aria-hidden="true" />
                <span>Doğrula ve Giriş Yap</span>
              </>
            )}
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
            <button
              type="button"
              onClick={() => {
                setUseBackupCode((prev) => !prev);
                setCode("");
                setFormError(null);
                setFieldErrors({});
              }}
              className="inline-flex min-h-11 items-center gap-1.5 font-medium text-[var(--primary)] hover:underline"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              <span>
                {useBackupCode
                  ? "Doğrulama uygulaması kodu kullan"
                  : "Yedek kod kullan"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setStep("credentials");
                setCode("");
                setFormError(null);
                setFieldErrors({});
              }}
              className="inline-flex min-h-11 items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Geri dön</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
