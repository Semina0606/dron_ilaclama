"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  getIstanbulTodayString,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import { createPublicAppointmentAction } from "@/server/actions/public-appointment.actions";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
        },
      ) => string;
      reset?: (widgetId?: string) => void;
    };
  }
}

export function PublicAppointmentForm({
  turnstileSiteKey,
}: {
  turnstileSiteKey: string | null;
}) {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [region, setRegion] = useState("");
  const [estimatedDecare, setEstimatedDecare] = useState("");
  const [date, setDate] = useState(getIstanbulTodayString());
  const [timeSlot, setTimeSlot] = useState<AppointmentTimeSlotKey>("MORNING");
  const [preferredNote, setPreferredNote] = useState("");
  const [kvkkConsent, setKvkkConsent] = useState(false);
  const [website, setWebsite] = useState(""); // Honeypot
  const [turnstileToken, setTurnstileToken] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const turnstileRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey || !turnstileRef.current || !window.turnstile) return;
    window.turnstile.render(turnstileRef.current, {
      sitekey: turnstileSiteKey,
      callback: (token) => setTurnstileToken(token),
      "expired-callback": () => setTurnstileToken(""),
    });
  }, [turnstileSiteKey]);

  function handleScriptLoad() {
    if (!turnstileSiteKey || !turnstileRef.current || !window.turnstile) return;
    window.turnstile.render(turnstileRef.current, {
      sitekey: turnstileSiteKey,
      callback: (token) => setTurnstileToken(token),
      "expired-callback": () => setTurnstileToken(""),
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await createPublicAppointmentAction({
        fullName,
        phone,
        email,
        region,
        estimatedDecare,
        date,
        timeSlot,
        preferredNote,
        kvkkConsent,
        website,
        turnstileToken,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        setFieldErrors(result.error.fieldErrors ?? {});
        toast.error(result.error.message);
        return;
      }

      setSuccessMessage(result.data.message);
      toast.success("Randevu talebiniz alındı.");
    });
  }

  if (successMessage) {
    return (
      <div className="space-y-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-[var(--shadow)] sm:p-8">
        <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <CheckCircle2 className="size-7" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-extrabold text-[var(--text)]">
          Randevu Talebiniz Alındı
        </h2>
        <p className="text-sm leading-6 text-[var(--text-muted)]">{successMessage}</p>
        <div className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setSuccessMessage(null);
              setFullName("");
              setPhone("");
              setEmail("");
              setRegion("");
              setEstimatedDecare("");
              setPreferredNote("");
              setKvkkConsent(false);
            }}
          >
            Yeni Talep Oluştur
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] sm:p-7"
    >
      {turnstileSiteKey ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onLoad={handleScriptLoad}
        />
      ) : null}

      {formError ? (
        <div
          role="alert"
          className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger-ink)]"
        >
          {formError}
        </div>
      ) : null}

      {/* Botlara karsi gorunmez honeypot alani */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="pub-website">Web sitesi</label>
        <input
          id="pub-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="pub-name" className="block text-sm font-semibold text-[var(--text)]">
            Ad Soyad *
          </label>
          <Input
            id="pub-name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Örn. Ali Kaya"
            aria-invalid={Boolean(fieldErrors.fullName)}
            disabled={isPending}
            required
          />
          {fieldErrors.fullName ? (
            <p className="text-xs font-medium text-[var(--danger-ink)]">
              {fieldErrors.fullName[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pub-phone" className="block text-sm font-semibold text-[var(--text)]">
            Cep Telefonu *
          </label>
          <Input
            id="pub-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0 532 123 45 67"
            aria-invalid={Boolean(fieldErrors.phone)}
            disabled={isPending}
            required
          />
          {fieldErrors.phone ? (
            <p className="text-xs font-medium text-[var(--danger-ink)]">
              {fieldErrors.phone[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pub-email" className="block text-sm font-semibold text-[var(--text)]">
            E-posta (isteğe bağlı)
          </label>
          <Input
            id="pub-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Bilgilendirme için e-posta"
            aria-invalid={Boolean(fieldErrors.email)}
            disabled={isPending}
          />
          {fieldErrors.email ? (
            <p className="text-xs font-medium text-[var(--danger-ink)]">
              {fieldErrors.email[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pub-region" className="block text-sm font-semibold text-[var(--text)]">
            Bölge / İlçe *
          </label>
          <Input
            id="pub-region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            placeholder="Örn. Bafra / Samsun"
            aria-invalid={Boolean(fieldErrors.region)}
            disabled={isPending}
            required
          />
          {fieldErrors.region ? (
            <p className="text-xs font-medium text-[var(--danger-ink)]">
              {fieldErrors.region[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pub-decare" className="block text-sm font-semibold text-[var(--text)]">
            Tahmini Dönüm *
          </label>
          <Input
            id="pub-decare"
            inputMode="decimal"
            value={estimatedDecare}
            onChange={(e) => setEstimatedDecare(e.target.value)}
            placeholder="Örn. 60"
            aria-invalid={Boolean(fieldErrors.estimatedDecare)}
            disabled={isPending}
            required
          />
          {fieldErrors.estimatedDecare ? (
            <p className="text-xs font-medium text-[var(--danger-ink)]">
              {fieldErrors.estimatedDecare[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pub-date" className="block text-sm font-semibold text-[var(--text)]">
            Tercih Edilen Tarih *
          </label>
          <Input
            id="pub-date"
            type="date"
            min={getIstanbulTodayString()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={Boolean(fieldErrors.date)}
            disabled={isPending}
            required
          />
          {fieldErrors.date ? (
            <p className="text-xs font-medium text-[var(--danger-ink)]">
              {fieldErrors.date[0]}
            </p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="pub-slot" className="block text-sm font-semibold text-[var(--text)]">
            Zaman Dilimi *
          </label>
          <select
            id="pub-slot"
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value as AppointmentTimeSlotKey)}
            disabled={isPending}
            className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            {(Object.keys(TIME_SLOT_CONFIG) as AppointmentTimeSlotKey[]).map((key) => (
              <option key={key} value={key}>
                {TIME_SLOT_CONFIG[key].label} ({TIME_SLOT_CONFIG[key].rangeLabel})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="pub-note" className="block text-sm font-semibold text-[var(--text)]">
            Ek Not (Ürün türü / Konum tarifi)
          </label>
          <Textarea
            id="pub-note"
            rows={2}
            value={preferredNote}
            onChange={(e) => setPreferredNote(e.target.value)}
            placeholder="Örn. Çeltik tarlası, sabah rüzgarsız saat tercih edilir."
            disabled={isPending}
            className="rounded-[12px] border-[var(--control-border)] bg-[var(--surface)]"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-sm text-[var(--text)]">
            <input
              type="checkbox"
              checked={kvkkConsent}
              onChange={(e) => setKvkkConsent(e.target.checked)}
              disabled={isPending}
              aria-invalid={Boolean(fieldErrors.kvkkConsent)}
              className="mt-1 size-4 accent-[var(--primary)]"
            />
            <span>
              <Link
                href="/kvkk"
                target="_blank"
                className="font-semibold text-[var(--primary-ink)] underline underline-offset-4"
              >
                KVKK Aydınlatma Metni
              </Link>{" "}
              kapsamında iletişim bilgilerimin randevu planlaması için işlenmesini onaylıyorum.
            </span>
          </label>
          {fieldErrors.kvkkConsent ? (
            <p className="text-xs font-medium text-[var(--danger-ink)]">
              {fieldErrors.kvkkConsent[0]}
            </p>
          ) : null}
        </div>
      </div>

      {turnstileSiteKey ? (
        <div ref={turnstileRef} className="min-h-16" />
      ) : (
        <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
          <ShieldCheck className="size-4 text-[var(--primary)]" aria-hidden="true" />
          <span>Spam ve hız sınırlaması koruması aktiftir.</span>
        </p>
      )}

      <Button type="submit" disabled={isPending} className="w-full">
        {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        <span>{isPending ? "Talebiniz gönderiliyor..." : "Randevu Talebi Gönder"}</span>
      </Button>
    </form>
  );
}
