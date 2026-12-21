"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

function buildFallbackReference(): string {
  return `DRT-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  const [fallbackRef] = useState(buildFallbackReference);
  const referenceCode = error.digest ?? fallbackRef;

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-[var(--danger-soft)] text-[var(--danger-ink)]">
        <AlertTriangle className="size-7" aria-hidden="true" />
      </div>
      <h1 className="text-2xl font-bold text-[var(--text)]">
        Bir şeyler ters gitti
      </h1>
      <p className="mt-2 text-base text-[var(--text-muted)]">
        İsteğiniz şu anda tamamlanamadı. Lütfen tekrar deneyin.
      </p>
      <p
        role="alert"
        className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2 text-sm text-[var(--text-muted)]"
      >
        Referans kodu: <strong className="text-[var(--text)]">{referenceCode}</strong>
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--on-primary)] transition hover:bg-[var(--primary-hover)]"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          Tekrar dene
        </button>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] transition hover:bg-[var(--surface-2)]"
        >
          Ana sayfaya dön
        </Link>
      </div>
    </main>
  );
}
