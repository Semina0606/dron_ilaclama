import Link from "next/link";
import { AlertTriangle, Clock, FileCheck2 } from "lucide-react";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import { RECEIVABLE_STATUS_LABELS } from "@/lib/finance-constants";
import type { ReceivableRowDTO } from "@/server/services/finance-query.service";
import type {
  CheckRowDTO,
  ReceivablesAgingReportDTO,
} from "@/server/services/finance-reports.service";

export interface UpcomingPaymentsWidgetProps {
  upcomingReceivables: ReceivableRowDTO[];
  agingTotals: ReceivablesAgingReportDTO["totals"];
  dueSoonChecks: CheckRowDTO[];
  draftExpenseCount: number;
}

export function UpcomingPaymentsWidget({
  upcomingReceivables,
  agingTotals,
  dueSoonChecks,
  draftExpenseCount,
}: UpcomingPaymentsWidgetProps) {
  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <Clock className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Vadesi Yaklaşan Ödemeler & Yaşlandırma
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Açık alacaklar, gecikme dilimleri ve vadesi gelen çekler
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/payments"
          className="inline-flex min-h-9 items-center rounded-[12px] border border-[var(--control-border)] px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
        >
          Ödeme Takibi
        </Link>
      </div>

      {/* Kucuk Yaslandirma Ozeti */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            ["0-30 gün", agingTotals["0-30"], "bg-[var(--surface-2)] text-[var(--text)]"],
            ["31-60 gün", agingTotals["31-60"], "bg-[var(--accent-soft)] text-[var(--accent-ink)]"],
            ["61-90 gün", agingTotals["61-90"], "bg-[var(--accent-soft)] text-[var(--accent-ink)]"],
            ["90+ gün", agingTotals["90+"], "bg-[var(--danger-soft)] text-[var(--danger-ink)]"],
          ] as const
        ).map(([label, amount, toneClass]) => (
          <Link
            key={label}
            href="/dashboard/payments?tab=aging"
            className={`rounded-xl px-3 py-2 transition-opacity hover:opacity-90 ${toneClass}`}
          >
            <p className="text-[11px] font-medium opacity-80">{label}</p>
            <p className="mt-0.5 text-xs font-bold tabular-nums-money">
              {formatMoneyTR(amount)}
            </p>
          </Link>
        ))}
      </div>

      {dueSoonChecks.length > 0 ? (
        <Link
          href="/dashboard/payments?tab=checks"
          className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-ink)]"
        >
          <FileCheck2 className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Önümüzdeki 7 gün içinde vadesi gelen {dueSoonChecks.length} çek
            bulunuyor.
          </span>
        </Link>
      ) : null}

      {draftExpenseCount > 0 ? (
        <Link
          href="/dashboard/finance"
          className="mt-2 flex items-center gap-2 rounded-xl border border-[var(--info)]/30 bg-[var(--info-soft)] px-3 py-2 text-xs font-semibold text-[var(--info-ink)]"
        >
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          <span>
            Onay bekleyen {draftExpenseCount} tekrarlayan gider taslağı var.
          </span>
        </Link>
      ) : null}

      {upcomingReceivables.length === 0 ? (
        <p className="mt-4 rounded-xl bg-[var(--surface-2)]/60 p-4 text-center text-xs text-[var(--text-muted)]">
          Vadesi yaklaşan veya gecikmiş açık alacak bulunmuyor.
        </p>
      ) : (
        <div className="mt-4 space-y-2">
          {upcomingReceivables.map((rec) => (
            <Link
              key={rec.id}
              href={`/dashboard/customers/${rec.customerId}`}
              className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--surface-2)]/60 p-3 transition-colors hover:bg-[var(--surface-2)]"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text)]">
                  {rec.customerName}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {rec.fieldName} · Vade:{" "}
                  {rec.dueDate ? formatDateTR(rec.dueDate) : "Hasatta"}
                  {rec.overdueDays > 0 ? ` (${rec.overdueDays} gün gecikme)` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-sm font-bold tabular-nums-money text-[var(--text)]">
                  {formatMoneyTR(rec.remainingAmount)}
                </p>
                <span
                  className={
                    rec.status === "OVERDUE"
                      ? "text-[11px] font-semibold text-[var(--danger-ink)]"
                      : "text-[11px] font-semibold text-[var(--accent-ink)]"
                  }
                >
                  {RECEIVABLE_STATUS_LABELS[rec.status]}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
