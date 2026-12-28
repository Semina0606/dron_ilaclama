"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  FileSpreadsheet,
  MessageCircle,
  Phone,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AddReceivableDialog } from "@/components/customers/add-receivable-dialog";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { CustomerImportDialog } from "@/components/customers/customer-import-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDecareTR } from "@/lib/date";
import { formatMoneyTR, formatPhoneTR } from "@/lib/format";
import { CUSTOMER_TAGS } from "@/lib/validators/customer";
import { deleteCustomerAction } from "@/server/actions/customer.actions";
import type { Role } from "@/server/dal/guards";
import type {
  CustomerListItemDTO,
  CustomerListResult,
} from "@/server/services/customer.service";

export interface CustomersListClientProps {
  data: CustomerListResult;
  initialQuery: string;
  initialTag: string;
  initialRegion: string;
  userRole: Role;
  balances?: Record<string, { balance: string; isAdvance: boolean }>;
}

export function CustomersListClient({
  data,
  initialQuery,
  initialTag,
  initialRegion,
  userRole,
  balances = {},
}: CustomersListClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerListItemDTO | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState<CustomerListItemDTO | null>(null);
  const [receivableTarget, setReceivableTarget] = useState<CustomerListItemDTO | null>(null);
  const [onlyDebtors, setOnlyDebtors] = useState(false);
  const [isDeleting, startDeleting] = useTransition();

  // 300 ms debounce arama
  useEffect(() => {
    if (query.trim() === initialQuery.trim()) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (query.trim()) {
        params.set("q", query.trim());
      } else {
        params.delete("q");
      }
      params.delete("page");
      router.replace(`/dashboard/customers?${params.toString()}`);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, initialQuery, router, searchParams]);

  function updateFilter(key: "tag" | "region" | "page", value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    if (key !== "page") {
      params.delete("page");
    }
    router.push(`/dashboard/customers?${params.toString()}`);
  }

  function handleConfirmDelete() {
    if (!deletingCustomer) return;
    startDeleting(async () => {
      const result = await deleteCustomerAction({ id: deletingCustomer.id });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Müşteri arşivlendi (soft delete).");
      setDeletingCustomer(null);
      router.refresh();
    });
  }

  const isAdmin = userRole === "ADMIN";
  const visibleItems = onlyDebtors
    ? data.items.filter((item) => {
        const b = balances[item.id];
        return Boolean(b && !b.isAdvance && b.balance !== "0.00");
      })
    : data.items;
  const debtorCount = isAdmin
    ? data.items.filter((item) => {
        const b = balances[item.id];
        return Boolean(b && !b.isAdvance && b.balance !== "0.00");
      }).length
    : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Müşteriler & Tarlalar"
        description="Çiftçi kartlarını, tarla parsellerini ve portal erişimlerini yönetin."
        badge={
          <Badge variant="secondary" className="tabular-nums">
            {data.total} kayıt
          </Badge>
        }
        actions={
          <>
            <Button type="button" variant="outline" onClick={() => setImportOpen(true)}>
              <FileSpreadsheet className="size-4" aria-hidden="true" />
              <span>Excel / CSV İçe Aktar</span>
            </Button>
            <Button
              type="button"
              onClick={() => {
                setEditingCustomer(null);
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Yeni Müşteri</span>
            </Button>
          </>
        }
      />

      {/* Arama ve Filtreler */}
      <div className="grid gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ad, telefon, bölge veya e-posta ara..."
            aria-label="Müşteri ara"
            className="pl-9"
          />
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label="Etiket filtresi"
            value={initialTag}
            onChange={(e) => updateFilter("tag", e.target.value)}
            className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="">Tüm Etiketler</option>
            {CUSTOMER_TAGS.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-3">
          <select
            aria-label="Bölge filtresi"
            value={initialRegion}
            onChange={(e) => updateFilter("region", e.target.value)}
            className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="">Tüm Bölgeler</option>
            {data.regions.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap items-center gap-2 sm:col-span-12">
            <button
              type="button"
              onClick={() => setOnlyDebtors((prev) => !prev)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                onlyDebtors
                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                  : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] hover:border-[var(--primary)]"
              }`}
            >
              <ReceiptText className="size-3.5" aria-hidden="true" />
              <span>Yalnız Borçlular ({debtorCount})</span>
            </button>
          </div>
        ) : null}
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            initialQuery || initialTag || initialRegion
              ? "Filtreye uygun müşteri bulunamadı"
              : "Henüz müşteri kaydı yok"
          }
          description="İlk müşterinizi tek tek ekleyebilir veya mevcut listenizi Excel/CSV dosyasından toplu aktarabilirsiniz."
          actionLabel="İlk Müşteriyi Ekle"
          onAction={() => {
            setEditingCustomer(null);
            setFormOpen(true);
          }}
        />
      ) : (
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
          {/* Masaustu Tablo */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <th className="px-4 py-3">Ad</th>
                  <th className="px-4 py-3">Telefon</th>
                  <th className="px-4 py-3">Bölge</th>
                  <th className="px-4 py-3 text-right">Tarla / Dönüm</th>
                  <th className="px-4 py-3 text-right">Bakiye</th>
                  <th className="px-4 py-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {visibleItems.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--surface-2)]/60">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/customers/${item.id}`}
                        className="font-semibold text-[var(--text)] hover:text-[var(--primary-ink)] hover:underline"
                      >
                        {item.fullName}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        {item.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary-ink)]"
                          >
                            {tag}
                          </span>
                        ))}
                        {item.hasPortalAccess ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--info-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--info-ink)]">
                            <UserCheck className="size-3" aria-hidden="true" />
                            Portal
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap text-[var(--text)]">
                      {formatPhoneTR(item.phone)}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{item.region}</td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap text-[var(--text)]">
                      {item.fieldCount} tarla · {formatDecareTR(item.totalDecare)} da
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums-money">
                      {!isAdmin ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : (() => {
                        const b = balances[item.id];
                        if (!b || b.balance === "0.00") {
                          return (
                            <span className="text-[var(--text-muted)]">
                              0,00 ₺
                            </span>
                          );
                        }
                        if (b.isAdvance) {
                          return (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--info-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--info-ink)]">
                              <span>Avans</span>
                              <span>
                                {formatMoneyTR(b.balance.replace(/^-/, ""))}
                              </span>
                            </span>
                          );
                        }
                        return (
                          <span className="font-bold text-[var(--accent-ink)]">
                            {formatMoneyTR(b.balance)}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {isAdmin ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label={`${item.fullName} alacak ekle`}
                            onClick={() => setReceivableTarget(item)}
                            className="mr-1 min-h-8 gap-1 rounded-lg px-2.5 text-xs"
                          >
                            <ReceiptText className="size-3.5" aria-hidden="true" />
                            <span>Alacak</span>
                          </Button>
                        ) : null}
                        <a
                          href={`tel:${item.phone}`}
                          aria-label={`${item.fullName} ara`}
                          className="inline-flex size-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                        >
                          <Phone className="size-4" aria-hidden="true" />
                        </a>
                        <a
                          href={`https://wa.me/${item.phone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${item.fullName} WhatsApp`}
                          className="inline-flex size-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                        >
                          <MessageCircle className="size-4" aria-hidden="true" />
                        </a>
                        <Link
                          href={`/dashboard/customers/${item.id}`}
                          aria-label={`${item.fullName} detayı`}
                          className="inline-flex size-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                        >
                          <Eye className="size-4" aria-hidden="true" />
                        </Link>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`${item.fullName} düzenle`}
                          onClick={() => {
                            setEditingCustomer(item);
                            setFormOpen(true);
                          }}
                        >
                          <Edit3 className="size-4" aria-hidden="true" />
                        </Button>
                        {isAdmin ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`${item.fullName} sil`}
                            onClick={() => setDeletingCustomer(item)}
                          >
                            <Trash2 className="size-4 text-[var(--danger)]" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobil Kart Listesi (360 px uyumlu) */}
          <div className="divide-y divide-[var(--border)] md:hidden">
            {data.items.map((item) => (
              <div key={item.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/customers/${item.id}`}
                      className="block truncate text-base font-bold text-[var(--text)]"
                    >
                      {item.fullName}
                    </Link>
                    <p className="text-sm tabular-nums text-[var(--text-muted)]">
                      {formatPhoneTR(item.phone)}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums-money">
                    {!isAdmin ? (
                      <span className="text-[var(--text-muted)]">Bakiye: —</span>
                    ) : (() => {
                      const b = balances[item.id];
                      if (!b || b.balance === "0.00") {
                        return (
                          <span className="text-[var(--text-muted)]">0,00 ₺</span>
                        );
                      }
                      if (b.isAdvance) {
                        return (
                          <span className="rounded-full bg-[var(--info-soft)] px-2 py-0.5 text-[var(--info-ink)]">
                            Avans {formatMoneyTR(b.balance.replace(/^-/, ""))}
                          </span>
                        );
                      }
                      return (
                        <span className="text-[var(--accent-ink)]">
                          Borç {formatMoneyTR(b.balance)}
                        </span>
                      );
                    })()}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span>{item.region}</span>
                  <span className="tabular-nums font-medium text-[var(--text)]">
                    {item.fieldCount} tarla · {formatDecareTR(item.totalDecare)} da
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={`/dashboard/customers/${item.id}`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--primary-soft)] px-3.5 text-xs font-semibold text-[var(--primary-ink)]"
                  >
                    <Eye className="size-3.5" aria-hidden="true" />
                    Detay
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingCustomer(item);
                      setFormOpen(true);
                    }}
                  >
                    Düzenle
                  </Button>
                  {isAdmin ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeletingCustomer(item)}
                      className="text-[var(--danger-ink)]"
                    >
                      Sil
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {/* Sayfalama */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-4 py-3 text-sm">
            <span className="tabular-nums text-[var(--text-muted)]">
              Sayfa {data.page} / {data.totalPages} ({data.total} müşteri)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={data.page <= 1}
                onClick={() => updateFilter("page", String(data.page - 1))}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                <span>Önceki</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={data.page >= data.totalPages}
                onClick={() => updateFilter("page", String(data.page + 1))}
              >
                <span>Sonraki</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editingCustomer}
        onSaved={() => router.refresh()}
      />

      <CustomerImportDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImported={() => router.refresh()}
      />

      <ConfirmDialog
        open={Boolean(deletingCustomer)}
        onOpenChange={(open) => !open && setDeletingCustomer(null)}
        title="Müşteriyi arşivle"
        description={`"${deletingCustomer?.fullName ?? ""}" kaydı ve bağlı tarlaları listeden kaldırılacak (soft delete). Finansal geçmiş ve denetim kayıtları korunur.`}
        confirmLabel="Evet, Arşivle"
        loading={isDeleting}
        onConfirm={handleConfirmDelete}
      />

      {receivableTarget ? (
        <AddReceivableDialog
          open={Boolean(receivableTarget)}
          onOpenChange={(open) => {
            if (!open) setReceivableTarget(null);
          }}
          customerId={receivableTarget.id}
          customerName={receivableTarget.fullName}
          onCreated={() => router.refresh()}
        />
      ) : null}
    </div>
  );
}
