import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert, Wrench } from "lucide-react";

export const metadata: Metadata = {
  title: "Bakım Çalışması — DROTAR",
  robots: { index: false, follow: false },
};

export default function MaintenancePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-ink)]">
        <Wrench className="size-7" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)] sm:text-3xl">
        Sistem Planlı Bakım Modunda
      </h1>
      <p className="mt-3 text-base leading-relaxed text-[var(--text-muted)]">
        DROTAR platformunda güvenlik ve performans güncellemesi yapılıyor. Kısa
        süre içinde hizmete devam edeceğiz.
      </p>
      <div
        role="status"
        className="mt-6 flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text-muted)] shadow-[var(--shadow)]"
      >
        <ShieldAlert
          className="size-4 shrink-0 text-[var(--accent-ink)]"
          aria-hidden="true"
        />
        <span>Bakım sırasında yalnızca yetkili yöneticiler sisteme erişebilir.</span>
      </div>
      <div className="mt-6">
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
        >
          Yönetici Girişi
        </Link>
      </div>
    </main>
  );
}
