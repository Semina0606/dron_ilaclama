"use client";

import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  FlaskConical,
  Pencil,
  Plus,
  RefreshCw,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import type {
  ChemicalStockDTO,
  StockMovementDTO,
} from "@/server/services/stock.service";

export interface StockTabProps {
  stocks: ChemicalStockDTO[];
  movements: StockMovementDTO[];
  isAdmin: boolean;
  onAddStock: () => void;
  onEditStock: (s: ChemicalStockDTO) => void;
  onAddMovement: (stockId?: string) => void;
}

export function StockTab({
  stocks,
  movements,
  isAdmin,
  onAddStock,
  onEditStock,
  onAddMovement,
}: StockTabProps) {
  const lowItems = stocks.filter((s) => s.isLowStock);

  return (
    <div className="space-y-6">
      {lowItems.length > 0 ? (
        <div
          role="status"
          className="rounded-[var(--radius-card)] border border-[var(--danger)]/40 bg-[var(--danger-soft)]/70 p-4"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-[var(--danger-ink)]">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            <span>Kritik stok seviyesinin altında {lowItems.length} ilaç var</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text)]">
            {lowItems
              .map((s) => `${s.name} (${s.currentQuantity} ${s.unitLabel})`)
              .join(" · ")}
          </p>
        </div>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              İlaç & Kimyasal Stokları
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Operasyon kaydında stok otomatik düşer, iptalde ters hareketle iade edilir.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {stocks.length > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onAddMovement()}
                className="min-h-11 gap-1.5"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>Stok Hareketi</span>
              </Button>
            ) : null}
            {isAdmin ? (
              <Button type="button" onClick={onAddStock} className="min-h-11 gap-1.5">
                <Plus className="size-4" aria-hidden="true" />
                <span>Yeni İlaç</span>
              </Button>
            ) : null}
          </div>
        </div>

        {stocks.length === 0 ? (
          <EmptyState
            icon={FlaskConical}
            title="Henüz ilaç stok kartı yok"
            description="İlaç ve gübre stoklarınızı ekleyerek kritik eşik uyarılarını ve operasyon tüketimlerini takip edin."
          />
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/50 text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">İlaç Adı</th>
                  <th className="px-4 py-3 text-right font-semibold">Mevcut</th>
                  <th className="px-4 py-3 text-right font-semibold">Kritik Eşik</th>
                  <th className="px-4 py-3 text-right font-semibold">Birim Maliyet</th>
                  <th className="px-4 py-3 font-semibold">Durum</th>
                  <th className="px-4 py-3 text-right font-semibold">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {stocks.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-semibold text-[var(--text)]">
                      {s.name}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums whitespace-nowrap">
                      {s.currentQuantity} {s.unitLabel}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {s.criticalThreshold} {s.unitLabel}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                      {formatMoneyTR(s.unitCost)}
                    </td>
                    <td className="px-4 py-3">
                      {s.isLowStock ? (
                        <StatusBadge variant="overdue" label="Kritik Seviye" />
                      ) : (
                        <StatusBadge variant="completed" label="Yeterli" />
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onAddMovement(s.id)}
                        >
                          Hareket
                        </Button>
                        {isAdmin ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => onEditStock(s)}
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {movements.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text)]">Son Stok Hareketleri</h2>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/50 text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tarih</th>
                  <th className="px-4 py-3 font-semibold">İlaç</th>
                  <th className="px-4 py-3 font-semibold">Tür</th>
                  <th className="px-4 py-3 text-right font-semibold">Miktar</th>
                  <th className="px-4 py-3 text-right font-semibold">Son Bakiye</th>
                  <th className="px-4 py-3 font-semibold">Neden</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {movements.slice(0, 25).map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {formatDateTR(m.createdAt.slice(0, 10))}
                    </td>
                    <td className="px-4 py-3 font-medium">{m.chemicalName}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {m.type === "IN" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary-ink)]">
                          <ArrowUpCircle className="size-3.5" aria-hidden="true" />
                          {m.reversesMovementId ? "Ters İade" : "Giriş"}
                        </span>
                      ) : m.type === "OUT" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--danger-ink)]">
                          <ArrowDownCircle className="size-3.5" aria-hidden="true" />
                          Çıkış
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-ink)]">
                          <RefreshCw className="size-3.5" aria-hidden="true" />
                          Düzeltme
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap">
                      {m.type === "OUT" ? `-${m.quantity}` : m.quantity} {m.unitLabel}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                      {m.balanceAfter} {m.unitLabel}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">{m.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
