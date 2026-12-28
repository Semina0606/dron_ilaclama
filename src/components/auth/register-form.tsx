"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Building2, Eye, EyeOff, Loader2, User, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registerCustomerSchema } from "@/lib/validators/auth";
import { registerCustomerAction } from "@/server/actions/auth.actions";

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface RegisterFormProps {
  initialAccountType?: "CUSTOMER" | "ADMIN";
  initialOrganizationSlug?: string;
}

export function RegisterForm({
  initialAccountType = "CUSTOMER",
  initialOrganizationSlug = "",
}: RegisterFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [accountType, setAccountType] = useState<"CUSTOMER" | "ADMIN">(initialAccountType);
  const [companyName, setCompanyName] = useState("");
  const [organizationSlug, setOrganizationSlug] = useState(initialOrganizationSlug);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [region, setRegion] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [kvkkConsent, setKvkkConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [showPassword, setShowPassword] = useState(false);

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

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending || cooldownSec > 0) return;

    setFormError(null);
    setFieldErrors({});

    const parsed = registerCustomerSchema.safeParse({
      accountType,
      companyName,
      organizationSlug,
      fullName,
      phone,
      region,
      email,
      password,
      confirmPassword,
      kvkkConsent,
      website,
    });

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
      const result = await registerCustomerAction({
        accountType,
        companyName,
        organizationSlug,
        fullName,
        phone,
        region,
        email,
        password,
        confirmPassword,
        kvkkConsent,
        website,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        if (result.error.fieldErrors) {
          setFieldErrors(result.error.fieldErrors);
        }
        if (result.error.retryAfterSec && result.error.retryAfterSec > 0) {
          setCooldownSec(result.error.retryAfterSec);
        }
        return;
      }

      router.replace(result.data.redirectTo);
      router.refresh();
    });
  }

  const disabled = isPending || cooldownSec > 0;

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold tracking-tight text-[var(--text)]">
          Hesap Oluştur
        </h2>
        <p className="text-sm text-[var(--text-muted)]">
          {accountType === "ADMIN"
            ? "Kendi ilaçlama şirketinize özel yönetim paneli oluşturun. Müşterileriniz yalnızca size görünür."
            : "Müşteri portalından randevularınızı ve ödemelerinizi takip etmek için ücretsiz hesabınızı oluşturun."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-2)] p-1" role="tablist" aria-label="Hesap türü seçimi">
        <button
          type="button"
          role="tab"
          aria-selected={accountType === "CUSTOMER"}
          onClick={() => {
            setAccountType("CUSTOMER");
            setFieldErrors({});
            setFormError(null);
          }}
          className={`flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
            accountType === "CUSTOMER"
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
          aria-selected={accountType === "ADMIN"}
          onClick={() => {
            setAccountType("ADMIN");
            setFieldErrors({});
            setFormError(null);
          }}
          className={`flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${
            accountType === "ADMIN"
              ? "bg-[var(--surface)] text-[var(--primary)] shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text)]"
          }`}
        >
          <Building2 className="size-4" aria-hidden="true" />
          <span>Yönetici</span>
        </button>
      </div>

      {formError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger-ink)]"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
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

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div className="hidden" aria-hidden="true">
          <label htmlFor="reg-website">Web sitesi</label>
          <input
            id="reg-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        {accountType === "ADMIN" ? (
          <div className="space-y-1">
            <label htmlFor="reg-companyName" className="block text-sm font-medium text-[var(--text)]">
              Şirket / işletme adı
            </label>
            <Input
              id="reg-companyName"
              name="companyName"
              placeholder="Örn. Anadolu Dron İlaçlama"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              disabled={disabled}
              aria-invalid={Boolean(fieldErrors.companyName?.length)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldErrors.companyName?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.companyName[0]}</p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-1">
            <label htmlFor="reg-orgSlug" className="block text-sm font-medium text-[var(--text)]">
              Firma kodu <span className="font-normal text-[var(--text-muted)]">(isteğe bağlı)</span>
            </label>
            <Input
              id="reg-orgSlug"
              name="organizationSlug"
              placeholder="Boş bırakırsanız varsayılan firma seçilir"
              value={organizationSlug}
              onChange={(e) => setOrganizationSlug(e.target.value)}
              disabled={disabled}
              aria-invalid={Boolean(fieldErrors.organizationSlug?.length)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldErrors.organizationSlug?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.organizationSlug[0]}</p>
            ) : null}
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="reg-fullName" className="block text-sm font-medium text-[var(--text)]">
            Ad soyad
          </label>
          <Input
            id="reg-fullName"
            name="fullName"
            autoComplete="name"
            placeholder="Örn. Ahmet Yılmaz"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors.fullName?.length)}
            className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
          />
          {fieldErrors.fullName?.[0] ? (
            <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.fullName[0]}</p>
          ) : null}
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="reg-phone" className="block text-sm font-medium text-[var(--text)]">
              Cep telefonu
            </label>
            <Input
              id="reg-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0 532 123 45 67"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={disabled}
              aria-invalid={Boolean(fieldErrors.phone?.length)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldErrors.phone?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.phone[0]}</p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-region" className="block text-sm font-medium text-[var(--text)]">
              Bölge / ilçe
            </label>
            <Input
              id="reg-region"
              name="region"
              autoComplete="address-level2"
              placeholder="Örn. Polatlı / Ankara"
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              disabled={disabled}
              aria-invalid={Boolean(fieldErrors.region?.length)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldErrors.region?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.region[0]}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="reg-email" className="block text-sm font-medium text-[var(--text)]">
            E-posta adresi
          </label>
          <Input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="ornek@eposta.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={disabled}
            aria-invalid={Boolean(fieldErrors.email?.length)}
            className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
          />
          {fieldErrors.email?.[0] ? (
            <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.email[0]}</p>
          ) : null}
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="reg-password" className="block text-sm font-medium text-[var(--text)]">
              Şifre
            </label>
            <div className="relative">
              <Input
                id="reg-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="En az 10 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={disabled}
                aria-invalid={Boolean(fieldErrors.password?.length)}
                className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] pr-11 pl-3.5 text-base"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                aria-pressed={showPassword}
                className="absolute top-0 right-0 flex size-11 items-center justify-center rounded-r-xl text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
              </button>
            </div>
            {fieldErrors.password?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.password[0]}</p>
            ) : null}
          </div>

          <div className="space-y-1">
            <label htmlFor="reg-confirmPassword" className="block text-sm font-medium text-[var(--text)]">
              Şifre tekrarı
            </label>
            <Input
              id="reg-confirmPassword"
              name="confirmPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Şifreyi tekrar girin"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={disabled}
              aria-invalid={Boolean(fieldErrors.confirmPassword?.length)}
              className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
            />
            {fieldErrors.confirmPassword?.[0] ? (
              <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.confirmPassword[0]}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1 pt-0.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--text-muted)]">
            <input
              type="checkbox"
              name="kvkkConsent"
              checked={kvkkConsent}
              onChange={(e) => setKvkkConsent(e.target.checked)}
              disabled={disabled}
              className="mt-0.5 size-4 rounded border-[var(--control-border)] accent-[var(--primary)]"
            />
            <span>
              <Link href="/kvkk" target="_blank" className="font-medium text-[var(--primary)] underline underline-offset-2">
                KVKK aydınlatma metnini
              </Link>{" "}
              okudum ve kişisel verilerimin işlenmesini kabul ediyorum.
            </span>
          </label>
          {fieldErrors.kvkkConsent?.[0] ? (
            <p className="text-xs font-medium text-[var(--danger)]">{fieldErrors.kvkkConsent[0]}</p>
          ) : null}
        </div>

        <Button
          type="submit"
          disabled={disabled}
          className="h-12 w-full rounded-xl text-base font-semibold active:scale-[0.98]"
        >
          {isPending ? (
            <>
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              <span>Hesap oluşturuluyor...</span>
            </>
          ) : cooldownSec > 0 ? (
            <span>Tekrar deneyin ({formatCountdown(cooldownSec)})</span>
          ) : (
            <>
              <UserPlus className="size-5" aria-hidden="true" />
              <span>Hesap Oluştur</span>
            </>
          )}
        </Button>
      </form>

      <p className="text-center text-sm text-[var(--text-muted)]">
        Zaten hesabınız var mı?{" "}
        <Link href="/login" className="font-semibold text-[var(--primary)] underline-offset-4 hover:underline">
          Giriş yap
        </Link>
      </p>
    </div>
  );
}
