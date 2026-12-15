"use client";

import { useState } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

function buildFallbackReference(): string {
  return `DRT-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
  const [fallbackRef] = useState(buildFallbackReference);
  const referenceCode = error.digest ?? fallbackRef;

  return (
    <html lang="tr">
      <body className="flex min-h-dvh items-center justify-center bg-[var(--bg)] px-6 py-16 text-[var(--text)]">
        <main className="max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-[var(--shadow)]">
          <h1 className="text-2xl font-bold">Sistem hatası oluştu</h1>
          <p className="mt-2 text-base text-[var(--text-muted)]">
            Beklenmeyen bir sorunla karşılaştık. Lütfen sayfayı yenileyip tekrar
            deneyin.
          </p>
          <p
            role="alert"
            className="mt-4 rounded-xl bg-[var(--surface-2)] px-4 py-2 text-sm text-[var(--text-muted)]"
          >
            Referans kodu: <strong className="text-[var(--text)]">{referenceCode}</strong>
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--on-primary)]"
          >
            Tekrar dene
          </button>
        </main>
      </body>
    </html>
  );
}
