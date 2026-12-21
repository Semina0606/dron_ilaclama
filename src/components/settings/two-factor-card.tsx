"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Loader2,
  ShieldAlert,
  ShieldCheck,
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
import { Input } from "@/components/ui/input";
import {
  confirmTwoFactorAction,
  disableTwoFactorAction,
  startTwoFactorAction,
} from "@/server/actions/security.actions";
import type { Role } from "@/server/dal/guards";
import type { TwoFactorSetupPayload } from "@/server/services/security.service";

interface TwoFactorCardProps {
  enabled: boolean;
  userRole: Role;
}

export function TwoFactorCard({ enabled, userRole }: TwoFactorCardProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [setupData, setSetupData] = useState<TwoFactorSetupPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [disableOpen, setDisableOpen] = useState(false);
  const [disablePassword, setDisablePassword] = useState("");

  function handleStartSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setErrorMsg(null);

    startTransition(async () => {
      const result = await startTwoFactorAction({ password });
      setPassword("");
      if (!result.ok) {
        setErrorMsg(result.error.message);
        return;
      }
      setSetupData(result.data);
      toast.info(
        "QR kodu okutun ve yedek kodlarınızı güvenli bir yere kaydedin.",
      );
    });
  }

  function handleConfirmSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    setErrorMsg(null);

    startTransition(async () => {
      const result = await confirmTwoFactorAction({ code: totpCode });
      if (!result.ok) {
        setErrorMsg(result.error.message);
        return;
      }
      setTotpCode("");
      setSetupData(null);
      toast.success("İki adımlı doğrulama (2FA) etkinleştirildi.");
      router.refresh();
    });
  }

  function handleDisable() {
    if (isPending) return;
    setErrorMsg(null);

    startTransition(async () => {
      const result = await disableTwoFactorAction({ password: disablePassword });
      setDisablePassword("");
      if (!result.ok) {
        setErrorMsg(result.error.message);
        return;
      }
      setDisableOpen(false);
      toast.success("İki adımlı doğrulama devre dışı bırakıldı.");
      router.refresh();
    });
  }

  async function copyBackupCodes() {
    if (!setupData) return;
    try {
      await navigator.clipboard.writeText(setupData.backupCodes.join("\n"));
      toast.success("Yedek kodlar panoya kopyalandı.");
    } catch {
      toast.error("Kodlar kopyalanamadı, lütfen elle not alın.");
    }
  }

  return (
    <Card className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] ring-0">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`flex size-10 items-center justify-center rounded-xl ${
                enabled
                  ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                  : "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
              }`}
            >
              {enabled ? (
                <ShieldCheck className="size-5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="size-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <CardTitle className="text-lg font-semibold">
                İki Adımlı Doğrulama (TOTP)
              </CardTitle>
              <CardDescription>
                Giriş sırasında telefonunuzdaki doğrulama uygulamasından tek
                kullanımlık kod ister.
              </CardDescription>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              enabled
                ? "bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                : "bg-[var(--accent-soft)] text-[var(--accent-ink)]"
            }`}
          >
            {enabled ? (
              <>
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                <span>Etkin</span>
              </>
            ) : (
              <>
                <AlertTriangle className="size-3.5" aria-hidden="true" />
                <span>Pasif</span>
              </>
            )}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {!enabled && userRole === "ADMIN" ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--accent-ink)]">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Yönetici hesapları için iki adımlı doğrulamanın etkinleştirilmesi
              güçle önerilir.
            </span>
          </div>
        ) : null}

        {errorMsg ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger-ink)]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        ) : null}

        {enabled ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-4">
            <p className="text-sm text-[var(--text-muted)]">
              Hesabınız TOTP ve tek kullanımlık yedek kodlarla korunuyor.
            </p>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setErrorMsg(null);
                setDisablePassword("");
                setDisableOpen(true);
              }}
              className="h-11 rounded-xl px-4 text-sm font-semibold"
            >
              2FA&apos;yı Devre Dışı Bırak
            </Button>
          </div>
        ) : setupData ? (
          <div className="space-y-5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/40 p-4 sm:p-5">
            <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent-soft)] px-4 py-3 text-xs font-medium text-[var(--accent-ink)]">
              Bu QR kodu, kurulum anahtarı ve yedek kodlar yalnızca bir kez
              gösterilir. Lütfen yedek kodları güvenli bir yere kaydedin.
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="flex flex-col items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <Image
                  src={setupData.qrCodeDataUrl}
                  alt="2FA QR Kodu"
                  width={200}
                  height={200}
                  unoptimized
                />
                {setupData.manualKey ? (
                  <div className="w-full text-center">
                    <p className="text-xs text-[var(--text-muted)]">
                      Elle kurulum anahtarı
                    </p>
                    <code className="mt-1 block break-all rounded-lg bg-[var(--surface-2)] px-2.5 py-1.5 font-mono text-xs">
                      {setupData.manualKey}
                    </code>
                  </div>
                ) : null}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    Tek Kullanımlık Yedek Kodlar
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={copyBackupCodes}
                    className="h-9 gap-1.5 rounded-lg px-3 text-xs"
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                    <span>Kopyala</span>
                  </Button>
                </div>
                <ul className="grid grid-cols-2 gap-2 font-mono text-xs">
                  {setupData.backupCodes.map((code) => (
                    <li
                      key={code}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-center"
                    >
                      {code}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <form
              onSubmit={handleConfirmSetup}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1.5">
                <label
                  htmlFor="totp-confirm-code"
                  className="block text-sm font-medium"
                >
                  Uygulamadaki 6 haneli kod
                </label>
                <Input
                  id="totp-confirm-code"
                  type="text"
                  inputMode="numeric"
                  placeholder="000000"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  disabled={isPending}
                  className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 font-mono text-base tracking-widest"
                />
              </div>
              <Button
                type="submit"
                disabled={isPending}
                className="h-11 rounded-xl px-5 text-sm font-semibold"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Kurulumu Tamamla</span>
              </Button>
            </form>
          </div>
        ) : (
          <form
            onSubmit={handleStartSetup}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="twofa-start-pwd"
                className="block text-sm font-medium"
              >
                Devam etmek için mevcut şifreniz
              </label>
              <Input
                id="twofa-start-pwd"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending}
                className="h-11 rounded-xl border-[var(--control-border)] bg-[var(--surface)] px-3.5 text-base"
              />
            </div>
            <Button
              type="submit"
              disabled={isPending || !password}
              className="h-11 rounded-xl px-5 text-sm font-semibold"
            >
              {isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : null}
              <span>2FA Kurulumunu Başlat</span>
            </Button>
          </form>
        )}

        <Dialog open={disableOpen} onOpenChange={setDisableOpen}>
          <DialogContent className="rounded-[var(--radius-card)] sm:max-w-md">
            <DialogHeader>
              <DialogTitle>2FA&apos;yı Devre Dışı Bırak</DialogTitle>
              <DialogDescription>
                İki adımlı doğrulamayı kapatmak için mevcut şifrenizi doğrulayın.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1.5">
              <label
                htmlFor="twofa-disable-pwd"
                className="block text-sm font-medium"
              >
                Mevcut şifreniz
              </label>
              <Input
                id="twofa-disable-pwd"
                type="password"
                autoComplete="current-password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                disabled={isPending}
                className="h-11 rounded-xl border-[var(--control-border)] px-3.5 text-base"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDisableOpen(false)}
                disabled={isPending}
                className="h-11 rounded-xl"
              >
                Vazgeç
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleDisable}
                disabled={isPending || !disablePassword}
                className="h-11 rounded-xl"
              >
                {isPending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : null}
                <span>Devre Dışı Bırak</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
