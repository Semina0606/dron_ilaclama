import Link from "next/link";
import { Sprout } from "lucide-react";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import type { SeasonSummaryDTO } from "@/server/services/season-followup.service";

export function SeasonSummaryCard({
  summary,
  isAdmin,
}: {
  summary: SeasonSummaryDTO;
  isAdmin: boolean;
}) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] px-5 py-4 shadow-[var(--shadow)]">
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <Sprout className="size-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Sezon Özeti ({formatDateTR(summary.seasonStart)} –{" "}
            {formatDateTR(summary.seasonEnd)})
          </p>
          <p className="text-sm font-bold text-[var(--text)] sm:text-base">
            Bu sezon{" "}
            <span className="tabular-nums text-[var(--primary-ink)]">
              {summary.customerCount} müşteri
            </span>
            ,{" "}
            <span className="tabular-nums text-[var(--primary-ink)]">
              {formatDecareTR(summary.totalDecare)} dönüm
            </span>
            ,{" "}
            <span className="tabular-nums text-[var(--primary-ink)]">
              {summary.operationCount} ilaçlama
            </span>
          </p>
        </div>
      </div>

      {isAdmin ? (
        <Link
          href="/dashboard/reports"
          className="inline-flex min-h-10 items-center rounded-full border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
        >
          Detaylı Raporlar
        </Link>
      ) : null}
    </section>
  );
}
