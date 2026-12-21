import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-[var(--info-soft)] text-[var(--info-ink)]">
        <Compass className="size-7" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold text-[var(--text)]">
        Sayfa bulunamadı
      </h1>
      <p className="mt-2 text-base text-[var(--text-muted)]">
        Aradığınız sayfa taşınmış veya kaldırılmış olabilir.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--on-primary)] transition hover:bg-[var(--primary-hover)]"
      >
        Ana sayfaya dön
      </Link>
    </main>
  );
}
