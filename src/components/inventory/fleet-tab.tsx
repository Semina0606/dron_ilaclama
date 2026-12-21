"use client";

import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  Pencil,
  Plane,
  Plus,
  Wrench,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDateTR } from "@/lib/date";
import { formatMoneyTR } from "@/lib/format";
import type {
  BatteryDTO,
  DroneDTO,
  MaintenanceLogDTO,
} from "@/server/services/fleet.service";

export interface FleetTabProps {
  drones: DroneDTO[];
  batteries: BatteryDTO[];
  maintenanceLogs: MaintenanceLogDTO[];
  isAdmin: boolean;
  onAddDrone: () => void;
  onEditDrone: (d: DroneDTO) => void;
  onAddBattery: () => void;
  onEditBattery: (b: BatteryDTO) => void;
  onAddMaintenance: (droneId?: string) => void;
}

const DRONE_STATUS_LABELS: Record<DroneDTO["status"], string> = {
  ACTIVE: "Aktif",
  MAINTENANCE: "Bakımda",
  RETIRED: "Hizmet Dışı",
};

export function FleetTab({
  drones,
  batteries,
  maintenanceLogs,
  isAdmin,
  onAddDrone,
  onEditDrone,
  onAddBattery,
  onEditBattery,
  onAddMaintenance,
}: FleetTabProps) {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Dron Filosu</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tamamlanan operasyonlarla uçuş saatleri otomatik artar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onAddMaintenance()}
              className="min-h-11 gap-1.5"
            >
              <Wrench className="size-4" aria-hidden="true" />
              <span>Bakım Ekle</span>
            </Button>
            {isAdmin ? (
              <Button type="button" onClick={onAddDrone} className="min-h-11 gap-1.5">
                <Plus className="size-4" aria-hidden="true" />
                <span>Yeni Dron</span>
              </Button>
            ) : null}
          </div>
        </div>

        {drones.length === 0 ? (
          <EmptyState
            icon={Plane}
            title="Henüz kayıtlı dron yok"
            description="Filonuzdaki dronları ekleyerek uçuş saatlerini ve bakım eşiklerini takip edin."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {drones.map((drone) => (
              <article
                key={drone.id}
                className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[var(--text)]">
                      {drone.name}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {drone.model} · Seri: <span className="font-mono">{drone.serialNo}</span>
                    </p>
                  </div>
                  <StatusBadge
                    variant={
                      drone.maintenanceAlert === "OVERDUE"
                        ? "overdue"
                        : drone.maintenanceAlert === "DUE_SOON"
                          ? "upcoming"
                          : drone.status === "ACTIVE"
                            ? "completed"
                            : "pending"
                    }
                    label={
                      drone.maintenanceAlert === "OVERDUE"
                        ? "Bakım Gecikti"
                        : drone.maintenanceAlert === "DUE_SOON"
                          ? "Bakım Yaklaşıyor"
                          : DRONE_STATUS_LABELS[drone.status]
                    }
                  />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-[12px] bg-[var(--surface-2)]/65 p-3 text-xs">
                  <div>
                    <span className="text-[var(--text-muted)]">Uçuş Saati</span>
                    <p className="mt-0.5 font-bold tabular-nums text-[var(--text)]">
                      {drone.totalFlightHours} sa
                    </p>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Sonraki Bakım</span>
                    <p className="mt-0.5 font-bold tabular-nums text-[var(--text)]">
                      {drone.nextMaintenanceHours} sa
                    </p>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)]">Kalan</span>
                    <p className="mt-0.5 font-bold tabular-nums text-[var(--text)]">
                      {drone.hoursUntilMaintenance} sa
                    </p>
                  </div>
                </div>

                {(drone.pilotLicenseExpiry || drone.insuranceExpiry) ? (
                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-[var(--text-muted)]">
                    {drone.pilotLicenseExpiry ? (
                      <span>Pilot Belgesi: {formatDateTR(drone.pilotLicenseExpiry)}</span>
                    ) : null}
                    {drone.insuranceExpiry ? (
                      <span>Sigorta: {formatDateTR(drone.insuranceExpiry)}</span>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                  <span className="text-xs text-[var(--text-muted)]">
                    {drone.batteryCount} batarya · Son bakım:{" "}
                    {drone.lastMaintenanceAt ? formatDateTR(drone.lastMaintenanceAt) : "—"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onAddMaintenance(drone.id)}
                    >
                      <Wrench className="size-3.5" aria-hidden="true" />
                      <span>Bakım</span>
                    </Button>
                    {isAdmin ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onEditDrone(drone)}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        <span>Düzenle</span>
                      </Button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">Bataryalar</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Döngü sayısı ve pil sağlığı yüzdesi takibi.
            </p>
          </div>
          {isAdmin ? (
            <Button type="button" variant="outline" onClick={onAddBattery} className="min-h-11 gap-1.5">
              <BatteryCharging className="size-4" aria-hidden="true" />
              <span>Yeni Batarya</span>
            </Button>
          ) : null}
        </div>

        {batteries.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 text-sm text-[var(--text-muted)]">
            Henüz batarya kaydı eklenmemiş.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/50 text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Kod</th>
                  <th className="px-4 py-3 font-semibold">Dron</th>
                  <th className="px-4 py-3 text-right font-semibold">Döngü</th>
                  <th className="px-4 py-3 text-right font-semibold">Sağlık</th>
                  <th className="px-4 py-3 font-semibold">Durum</th>
                  <th className="px-4 py-3 text-right font-semibold">İşlem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {batteries.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-[var(--text)]">
                      {b.code}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {b.droneName ?? "Atanmamış"}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {b.cycleCount} / {b.maxCycles}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      %{b.healthPercent}
                    </td>
                    <td className="px-4 py-3">
                      {b.needsAttention ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">
                          <AlertTriangle className="size-3.5" aria-hidden="true" />
                          Kontrol
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          İyi
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onEditBattery(b)}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                        <span>Düzenle</span>
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {maintenanceLogs.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[var(--text)]">Son Bakım Kayıtları</h2>
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/50 text-xs text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tarih</th>
                  <th className="px-4 py-3 font-semibold">Ekipman</th>
                  <th className="px-4 py-3 font-semibold">Tür</th>
                  <th className="px-4 py-3 text-right font-semibold">Maliyet</th>
                  <th className="px-4 py-3 font-semibold">Açıklama</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {maintenanceLogs.slice(0, 15).map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap">
                      {formatDateTR(m.performedAt)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {[m.droneName, m.batteryCode].filter(Boolean).join(" / ") || "—"}
                    </td>
                    <td className="px-4 py-3">{m.type}</td>
                    <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                      {m.cost ? formatMoneyTR(m.cost) : "—"}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {m.description || "—"}
                    </td>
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
