"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileSearch,
  Filter,
  RotateCcw,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTimeTR } from "@/lib/date";
import type { AuditLogListResult } from "@/server/services/audit-query.service";

interface AuditLogsClientProps {
  data: AuditLogListResult;
  filters: {
    query: string;
    action: string;
    entity: string;
    from: string;
    to: string;
  };
}

function buildSearchUrl(params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && String(v).trim() !== "") {
      sp.set(k, String(v).trim());
    }
  }
  const qs = sp.toString();
  return qs ? `/dashboard/settings/audit-logs?${qs}` : "/dashboard/settings/audit-logs";
}

export function AuditLogsClient({ data, filters }: AuditLogsClientProps) {
  const router = useRouter();
  const [query, setQuery] = useState(filters.query);
  const [action, setAction] = useState(filters.action);
  const [entity, setEntity] = useState(filters.entity);
  const [from, setFrom] = useState(filters.from);
  const [to, setTo] = useState(filters.to);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  function applyFilters(page = 1) {
    router.push(
      buildSearchUrl({
        q: query,
        action,
        entity,
        from,
        to,
        page: page > 1 ? page : undefined,
      }),
    );
  }

  function resetFilters() {
    setQuery("");
    setAction("");
    setEntity("");
    setFrom("");
    setTo("");
    router.push("/dashboard/settings/audit-logs");
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          applyFilters(1);
        }}
        className="grid gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="lg:col-span-2">
          <label htmlFor="audit-q" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Ara (ID, işlem, IP)
          </label>
          <Input
            id="audit-q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kayıt ID, işlem kodu veya IP..."
          />
        </div>

        <div>
          <label htmlFor="audit-action" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            İşlem Türü
          </label>
          <select
            id="audit-action"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            className="h-11 w-full rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="">Tümü</option>
            {data.actions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="audit-entity" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Varlık
          </label>
          <select
            id="audit-entity"
            value={entity}
            onChange={(e) => setEntity(e.target.value)}
            className="h-11 w-full rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="">Tümü</option>
            {data.entities.map((ent) => (
              <option key={ent} value={ent}>
                {ent}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="audit-from" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Başlangıç
          </label>
          <Input
            id="audit-from"
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>

        <div>
          <label htmlFor="audit-to" className="mb-1 block text-xs font-semibold text-[var(--text-muted)]">
            Bitiş
          </label>
          <Input
            id="audit-to"
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-6">
          <Button type="submit">
            <Filter className="size-4" aria-hidden="true" />
            <span>Filtrele</span>
          </Button>
          <Button type="button" variant="outline" onClick={resetFilters}>
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Sıfırla</span>
          </Button>
          <span className="ml-auto text-xs font-semibold tabular-nums text-[var(--text-muted)]">
            Toplam {data.total} kayıt · Sayfa {data.page} / {data.totalPages}
          </span>
        </div>
      </form>

      {data.items.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="Eşleşen denetim kaydı yok"
          description="Filtreleri temizleyerek tüm sistem denetim kayıtlarını görüntüleyebilirsiniz."
          actionLabel="Filtreleri Temizle"
          onAction={resetFilters}
        />
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/60 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <th className="px-4 py-3">Tarih / Saat</th>
                <th className="px-4 py-3">Kullanıcı</th>
                <th className="px-4 py-3">İşlem</th>
                <th className="px-4 py-3">Varlık / ID</th>
                <th className="px-4 py-3">IP</th>
                <th className="px-4 py-3 text-right">Detay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {data.items.map((item) => {
                const isOpen = expandedId === item.id;
                const hasDetails = item.oldData !== null || item.newData !== null;
                return (
                  <tr key={item.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-[var(--text)]">
                      {formatDateTimeTR(item.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--text)]">
                        {item.userName ?? "Sistem / Anonim"}
                      </p>
                      {item.userEmail ? (
                        <p className="text-xs text-[var(--text-muted)]">
                          {item.userEmail}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]">
                        {item.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--text)]">{item.entity}</p>
                      <p className="max-w-[180px] truncate font-mono text-xs text-[var(--text-muted)]">
                        {item.entityId}
                      </p>
                      {isOpen && hasDetails ? (
                        <div className="mt-2 space-y-2 rounded-lg bg-[var(--surface-2)] p-2.5 text-xs">
                          {item.oldData !== null ? (
                            <div>
                              <p className="font-semibold text-[var(--text-muted)]">Önceki Değer:</p>
                              <pre className="mt-1 max-w-[360px] overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-[var(--text)]">
                                {JSON.stringify(item.oldData, null, 2)}
                              </pre>
                            </div>
                          ) : null}
                          {item.newData !== null ? (
                            <div>
                              <p className="font-semibold text-[var(--text-muted)]">Yeni Değer:</p>
                              <pre className="mt-1 max-w-[360px] overflow-x-auto whitespace-pre-wrap break-all font-mono text-[11px] text-[var(--text)]">
                                {JSON.stringify(item.newData, null, 2)}
                              </pre>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[var(--text-muted)]">
                      {item.ip ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {hasDetails ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setExpandedId(isOpen ? null : item.id)}
                          aria-expanded={isOpen}
                        >
                          {isOpen ? (
                            <>
                              <ChevronUp className="size-4" aria-hidden="true" />
                              <span>Gizle</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="size-4" aria-hidden="true" />
                              <span>İncele</span>
                            </>
                          )}
                        </Button>
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={data.page <= 1}
            onClick={() => applyFilters(data.page - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            <span>Önceki</span>
          </Button>
          <span className="text-sm font-semibold tabular-nums text-[var(--text-muted)]">
            Sayfa {data.page} / {data.totalPages}
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={data.page >= data.totalPages}
            onClick={() => applyFilters(data.page + 1)}
          >
            <span>Sonraki</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
