import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PublicAppointmentForm } from "@/components/public/public-appointment-form";

export const metadata: Metadata = {
  title: "Dron İlaçlama Randevu Talebi — DROTAR",
  description: "Tarlanız için çevrimiçi dron ilaçlama randevu talebi oluşturun.",
};

export default function PublicAppointmentPage() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null;

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <Image
            src="/brand/drotar-logo.svg"
            alt="DROTAR logosu"
            width={36}
            height={36}
            priority
          />
          <span className="text-xl font-extrabold tracking-[0.08em] text-[var(--primary)]">
            DROTAR
          </span>
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-full border border-[var(--border)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
        >
          Müşteri / Personel Girişi
        </Link>
      </div>

      <div className="mb-6 space-y-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-3xl">
          Dron İlaçlama Randevu Talebi
        </h1>
        <p className="text-sm leading-6 text-[var(--text-muted)]">
          Tarlanızın bilgilerini ve uygun olduğunuz tarihi paylaşın. Ekibimiz kapasite ve hava
          durumunu kontrol ederek size dönüş yapacaktır.
        </p>
      </div>

      <PublicAppointmentForm turnstileSiteKey={siteKey} />
    </main>
  );
}
