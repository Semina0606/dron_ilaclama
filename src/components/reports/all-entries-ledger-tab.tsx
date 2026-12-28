"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FileText,
  Plus,
  Search,
  Wallet,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import type {
  LedgerKindFilter,
  LedgerScope,
  ReportsFullLedgerDTO,
  ReportsLedgerItemDTO,
} from "@/server/services/reports-ledger.service";

const KIND_OPTIONS = [
  { value: "ALL", label: "Tümü" },
  { value: "INCOME", label: "Gelirler" },
  { value: "EXPENSE", label: "Giderler" },
  { value: "OPERATION", label: "Operasyonlar" },
] as const;

const SCOPE_OPTIONS = [
  { value: "ALL", label: "Tüm Eklenenler" },
  { value: "RANGE", label: "Seçili Tarih Aralığı" },
] as const;

function EntryBadge({ item }: { item: ReportsLedgerItemDTO }) {
  if (item.entryKind === "INCOME") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]">
        <ArrowDownLeft className="size-3.5" aria-hidden="true" />
        <span>{item.badgeLabel}</span>
      </span>
    );
  }
  if (item.entryKind === "EXPENSE" || item.entryKind === "DRAFT_EXPENSE") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--danger-ink)]">
        <ArrowUpRight className="size-3.5" aria-hidden="true" />
        <span>{item.badgeLabel}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--info-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--info-ink)]">
      <Crosshair className="size-3.5" aria-hidden="true" />
      <span>{item.badgeLabel}</span>
    </span>
  );
}

export function AllEntriesLedgerTab({
  ledger,
}: {
  ledger: ReportsFullLedgerDTO;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [searchDraft, setSearchDraft] = useState(ledger.filter.query);

  function updateParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("tab", "gelir-gider");
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    router.push(`${pathname}?${next.toString()}`, { scroll: false });
  }

  useEffect(() => {
    const trimmed = searchDraft.trim();
    if (trimmed === ledger.filter.query) return;
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      next.set("tab", "gelir-gider");
      if (trimmed) next.set("ledgerQ", trimmed);
      else next.delete("ledgerQ");
      next.set("ledgerPage", "1");
      router.push(`${pathname}?${next.toString()}`, { scroll: false });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft, ledger.filter.query, pathname, router, searchParams]);

  return (
    <div className="space-y-4">
      {/* Ust Ozet Kartlari */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Toplam Gelir (Tahsilat)
          </p>
          <MoneyText amount={ledger.totals.totalIncome} size="lg" tone="positive" />
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            {ledger.totals.incomeCount} gelir kaydı
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Toplam Gider
          </p>
          <MoneyText amount={ledger.totals.totalExpense} size="lg" tone="negative" />
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            {ledger.totals.expenseCount} gider kaydı
            {ledger.totals.draftExpenseCount > 0
              ? ` (+${ledger.totals.draftExpenseCount} taslak: ${formatMoneyTR(ledger.totals.draftExpenseTotal)})`
              : ""}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Net Kasa (Gelir − Gider)
          </p>
          <MoneyText
            amount={ledger.totals.netCash}
            size="lg"
            tone={ledger.totals.netCash.startsWith("-") ? "negative" : "positive"}
          />
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {ledger.filter.scope === "ALL"
              ? "Eklenen tüm kayıtların net bakiyesi"
              : `${formatDateTR(ledger.filter.startDate)} – ${formatDateTR(ledger.filter.endDate)}`}
          </p>
        </div>

        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            Eklenen Operasyon Tutarı
          </p>
          <MoneyText amount={ledger.totals.completedOperationTotal} size="lg" />
          <p className="mt-1 text-xs tabular-nums text-[var(--text-muted)]">
            {ledger.totals.completedOperationCount} tamamlanan
            {ledger.totals.plannedOperationCount > 0
              ? ` · +${ledger.totals.plannedOperationCount} planlı (${formatMoneyTR(ledger.totals.plannedOperationTotal)})`
              : ""}
          </p>
        </div>
      </div>

      {/* Kategori Kirilimlari */}
      {ledger.incomeByCategory.length > 0 || ledger.expenseByCategory.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Gelir Kalemleri Özeti
            </h3>
            {ledger.incomeByCategory.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">Henüz gelir kaydı yok.</p>
            ) : (
              <div className="mt-2 divide-y divide-[var(--border)] text-xs">
                {ledger.incomeByCategory.map((row) => (
                  <div key={row.category} className="flex items-center justify-between py-2">
                    <span className="font-semibold text-[var(--text)]">
                      {row.category}{" "}
                      <span className="font-normal text-[var(--text-muted)]">({row.count})</span>
                    </span>
                    <MoneyText amount={row.amount} size="sm" tone="positive" />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Gider Kalemleri Özeti
            </h3>
            {ledger.expenseByCategory.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">Henüz gider kaydı yok.</p>
            ) : (
              <div className="mt-2 divide-y divide-[var(--border)] text-xs">
                {ledger.expenseByCategory.map((row) => (
                  <div key={row.category} className="flex items-center justify-between py-2">
                    <span className="font-semibold text-[var(--text)]">
                      {row.category}{" "}
                      <span className="font-normal text-[var(--text-muted)]">({row.count})</span>
                    </span>
                    <MoneyText amount={row.amount} size="sm" tone="negative" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Filtre ve Arama Cubugu */}
      <div className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Tüm Gelir, Gider ve Eklenen Kayıtlar
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Sisteme eklenen gelirler, giderler ve ilaçlama operasyonlarının tam dökümü.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              ariaLabel="Kapsam filtresi"
              options={SCOPE_OPTIONS}
              value={ledger.filter.scope}
              onChange={(val: LedgerScope) =>
                updateParams({ ledgerScope: val, ledgerPage: "1" })
              }
            />
            <Link
              href="/dashboard/finance"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Gelir / Gider Ekle</span>
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <SegmentedControl
            ariaLabel="Kayıt türü filtresi"
            options={KIND_OPTIONS}
            value={ledger.filter.kind}
            onChange={(val: LedgerKindFilter) =>
              updateParams({ ledgerKind: val === "ALL" ? null : val, ledgerPage: "1" })
            }
          />
          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <Input
              value={searchDraft}
              onChange={(e) => setSearchDraft(e.target.value)}
              placeholder="Kategori, müşteri, tarla veya açıklama ara..."
              aria-label="Kayıtlarda ara"
              className="pl-9"
            />
          </div>
        </div>

        {ledger.items.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title="Gösterilecek kayıt bulunamadı"
            description="Seçili filtreye uygun gelir, gider veya operasyon kaydı henüz bulunmuyor."
            actionLabel="Gelir & Gider Ekranına Git"
            onAction={() => router.push("/dashboard/finance")}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="py-2.5 pr-3">Tarih</th>
                    <th className="px-2.5 py-2.5">Tür</th>
                    <th className="px-2.5 py-2.5">Kalem / Başlık</th>
                    <th className="px-2.5 py-2.5">Müşteri / Açıklama</th>
                    <th className="px-2.5 py-2.5">Yöntem / Detay</th>
                    <th className="pl-2.5 py-2.5 text-right">Tutar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {ledger.items.map((item) => {
                    const sign =
                      item.isReversal ||
                      item.entryKind === "EXPENSE" ||
                      item.entryKind === "DRAFT_EXPENSE"
                        ? "−"
                        : item.entryKind === "INCOME"
                          ? "+"
                          : "";
                    return (
                      <tr
                        key={item.id}
                        className={
                          item.isReversed || item.isReversal
                            ? "bg-[var(--surface-2)]/40 opacity-80"
                            : "hover:bg-[var(--surface-2)]/60"
                        }
                      >
                        <td className="py-3 pr-3 whitespace-nowrap tabular-nums text-[var(--text)]">
                          {formatDateTR(item.date)}
                        </td>
                        <td className="px-2.5 py-3 whitespace-nowrap">
                          <EntryBadge item={item} />
                        </td>
                        <td className="px-2.5 py-3 font-semibold text-[var(--text)]">
                          {item.title}
                        </td>
                        <td className="max-w-xs px-2.5 py-3">
                          {item.customerId && item.customerName ? (
                            <Link
                              href={`/dashboard/customers/${item.customerId}`}
                              className="font-semibold text-[var(--primary-ink)] hover:underline"
                            >
                              {item.customerName}
                            </Link>
                          ) : null}
                          <p className="truncate text-xs text-[var(--text-muted)]">
                            {item.description}
                          </p>
                        </td>
                        <td className="px-2.5 py-3 text-xs text-[var(--text-muted)]">
                          {item.detailLabel}
                        </td>
                        <td className="pl-2.5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <span
                              className={`font-bold tabular-nums ${
                                item.isReversal || item.isReversed
                                  ? "line-through text-[var(--text-muted)]"
                                  : item.entryKind === "INCOME"
                                    ? "text-[var(--primary-ink)]"
                                    : item.entryKind === "EXPENSE" ||
                                        item.entryKind === "DRAFT_EXPENSE"
                                      ? "text-[var(--danger-ink)]"
                                      : "text-[var(--text)]"
                              }`}
                            >
                              {sign}
                              {formatMoneyTR(item.amount)}
                            </span>
                            {item.pdfHref ? (
                              <a
                                href={item.pdfHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="PDF Belgesi"
                                title="PDF Makbuz"
                                className="inline-flex size-9 items-center justify-center rounded-lg text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
                              >
                                <FileText className="size-4" aria-hidden="true" />
                              </a>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3 text-xs text-[var(--text-muted)]">
              <span className="tabular-nums">
                Toplam <strong className="text-[var(--text)]">{ledger.totalItems}</strong>{" "}
                kayıt · Sayfa {ledger.page} / {ledger.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={ledger.page <= 1}
                  onClick={() => updateParams({ ledgerPage: String(ledger.page - 1) })}
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                  <span>Önceki</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={ledger.page >= ledger.totalPages}
                  onClick={() => updateParams({ ledgerPage: String(ledger.page + 1) })}
                >
                  <span>Sonraki</span>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
