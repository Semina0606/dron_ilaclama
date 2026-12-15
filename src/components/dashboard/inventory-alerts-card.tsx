import Link from "next/link";
import { AlertTriangle, FlaskConical, Wrench } from "lucide-react";
import type { FleetAlertItem } from "@/server/services/fleet.service";
import type { ChemicalStockDTO } from "@/server/services/stock.service";

export interface InventoryAlertsCardProps {
  fleetAlerts: FleetAlertItem[];
  lowStockItems: ChemicalStockDTO[];
}

export function InventoryAlertsCard({
  fleetAlerts,
  lowStockItems,
}: InventoryAlertsCardProps) {
  if (fleetAlerts.length === 0 && lowStockItems.length === 0) {
    return null;
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">
              Filo Bakım & Kritik Stok Uyarıları
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Bakım eşiğine yaklaşan dronlar ve kritik seviyedeki ilaçlar
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/inventory"
          className="inline-flex min-h-9 items-center rounded-[12px] border border-[var(--control-border)] px-3 text-xs font-semibold text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
        >
          Filo & Stok
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {fleetAlerts.slice(0, 4).map((alert) => (
          <div
            key={alert.id}
            className="flex items-start gap-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)]/55 p-3"
          >
            <Wrench
              className="mt-0.5 size-4 shrink-0 text-[var(--accent-ink)]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--text)]">
                {alert.title}
              </p>
              <p className="text-xs text-[var(--text-muted)]">{alert.detail}</p>
            </div>
          </div>
        ))}

        {lowStockItems.slice(0, 4).map((item) => (
          <div
            key={item.id}
            className="flex items-start gap-2.5 rounded-[14px] border border-[var(--danger)]/35 bg-[var(--danger-soft)]/50 p-3"
          >
            <FlaskConical
              className="mt-0.5 size-4 shrink-0 text-[var(--danger-ink)]"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--danger-ink)]">
                Kritik Stok: {item.name}
              </p>
              <p className="text-xs text-[var(--text)] tabular-nums">
                Mevcut: {item.currentQuantity} {item.unitLabel} · Eşik:{" "}
                {item.criticalThreshold} {item.unitLabel}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
