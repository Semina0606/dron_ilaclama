import Link from "next/link";
import { CheckCircle2, ChevronRight, Plus } from "lucide-react";
import type { SetupWizardStep } from "@/server/services/business-profile.service";

export interface SetupWizardCardProps {
  steps: readonly SetupWizardStep[];
}

export function SetupWizardCard({ steps }: SetupWizardCardProps) {
  const completedCount = steps.filter((step) => step.completed).length;

  // Tum adimlar tamamlandiysa kart kaybolur.
  if (steps.length === 0 || completedCount >= steps.length) {
    return null;
  }

  const progressPct = Math.round((completedCount / steps.length) * 100);

  return (
    <section
      aria-label="Kurulum adımları"
      className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Kurulum Adımları
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            İşletmenizi kullanıma hazırlamak için kalan adımları tamamlayın.
          </p>
        </div>
        <span className="tabular-nums-money rounded-full bg-[var(--primary-soft)] px-3 py-1 text-xs font-bold text-[var(--primary-ink)]">
          {completedCount} / {steps.length}
        </span>
      </div>

      <div
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Kurulum ilerlemesi"
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]"
      >
        <div
          className="h-full rounded-full transition-[width] duration-200"
          style={{
            width: `${progressPct}%`,
            background: "var(--grad-brand)",
          }}
        />
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => (
          <li key={step.id}>
            <Link
              href={step.href}
              className="group flex min-h-14 items-center gap-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-3 transition-colors hover:border-[var(--primary)] hover:bg-[var(--surface-2)]/60"
            >
              <span
                className={
                  step.completed
                    ? "flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary-ink)]"
                    : "flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--info-soft)] text-[var(--info-ink)]"
                }
              >
                {step.completed ? (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                ) : (
                  <Plus className="size-4" aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-[var(--text)]">
                  {step.title}
                </span>
                <span className="block truncate text-xs text-[var(--text-muted)]">
                  {step.completed ? "Tamamlandı" : step.description}
                </span>
              </span>
              <ChevronRight
                className="size-4 shrink-0 text-[var(--text-muted)] transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
