"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatDecareTR } from "@/lib/date";
import {
  buildGoogleMapsDirectionsUrl,
  evaluateDayPlanCapacity,
} from "@/lib/day-plan-utils";
import { saveDayPlanAction } from "@/server/actions/season-plan.actions";
import type {
  DayPlanPageDataDTO,
  DayPlanStopItemDTO,
} from "@/server/services/day-plan.service";

export function DayPlanAdminBoard({ data }: { data: DayPlanPageDataDTO }) {
  const router = useRouter();
  const [selectedOperatorId, setSelectedOperatorId] = useState(
    data.operators[0]?.id ?? "",
  );

  const initialPlanMap = new Map<string, DayPlanStopItemDTO[]>(
    data.plans.map((p) => [p.operatorId, p.stops]),
  );

  const [stopsByOp, setStopsByOp] = useState<Record<string, DayPlanStopItemDTO[]>>(
    () => Object.fromEntries(initialPlanMap.entries()),
  );
  const [unassigned, setUnassigned] = useState<DayPlanStopItemDTO[]>(
    data.unassignedStops,
  );
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isSaving, startSaving] = useTransition();

  const currentStops = stopsByOp[selectedOperatorId] ?? [];
  const capacity = evaluateDayPlanCapacity({
    stops: currentStops,
    dailyCapacity: data.dailyCapacity,
    dailyMaxHours: data.dailyMaxHours,
  });
  const routeUrl = buildGoogleMapsDirectionsUrl(currentStops);

  // Bolgeye gore gruplanmis atanmamis duraklar
  const groupedUnassigned = new Map<string, DayPlanStopItemDTO[]>();
  for (const s of unassigned) {
    const list = groupedUnassigned.get(s.region) ?? [];
    list.push(s);
    groupedUnassigned.set(s.region, list);
  }

  function assignStop(stop: DayPlanStopItemDTO) {
    if (!selectedOperatorId) return;
    setUnassigned((prev) => prev.filter((item) => item.key !== stop.key));
    setStopsByOp((prev) => ({
      ...prev,
      [selectedOperatorId]: [...(prev[selectedOperatorId] ?? []), stop],
    }));
  }

  function removeStop(stop: DayPlanStopItemDTO) {
    setStopsByOp((prev) => ({
      ...prev,
      [selectedOperatorId]: (prev[selectedOperatorId] ?? []).filter(
        (item) => item.key !== stop.key,
      ),
    }));
    setUnassigned((prev) =>
      [...prev, stop].sort((a, b) => a.region.localeCompare(b.region, "tr")),
    );
  }

  function moveStop(fromIdx: number, toIdx: number) {
    if (toIdx < 0 || toIdx >= currentStops.length || fromIdx === toIdx) return;
    setStopsByOp((prev) => {
      const next = [...(prev[selectedOperatorId] ?? [])];
      const [moved] = next.splice(fromIdx, 1);
      if (moved) next.splice(toIdx, 0, moved);
      return { ...prev, [selectedOperatorId]: next };
    });
  }

  function handleSavePlan() {
    if (!selectedOperatorId) return;
    startSaving(async () => {
      const res = await saveDayPlanAction({
        date: data.date,
        operatorId: selectedOperatorId,
        stops: currentStops.map((s, idx) => ({
          appointmentId: s.appointmentId,
          operationId: s.operationId,
          sortOrder: idx,
          estimatedHours: s.estimatedHours,
          notes: s.notes || null,
        })),
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Gün planı ve rota sırası kaydedildi.");
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Sol: Bolgeye gore gruplanmis onayli randevular */}
      <section className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] lg:col-span-5">
        <h2 className="text-base font-bold text-[var(--text)]">
          Planlanmayı Bekleyen İşler ({unassigned.length})
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          Onaylı randevular bölgeye göre gruplanır; seçili operatörün rotasına
          ekleyin.
        </p>

        {unassigned.length === 0 ? (
          <p className="rounded-[12px] border border-dashed border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">
            Bu tarih için planlanmamış onaylı randevu kalmadı.
          </p>
        ) : (
          <div className="space-y-3">
            {[...groupedUnassigned.entries()].map(([region, stops]) => (
              <div key={region} className="space-y-2">
                <p className="text-xs font-bold text-[var(--primary-ink)]">
                  {region} ({stops.length})
                </p>
                {stops.map((stop) => (
                  <div
                    key={stop.key}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[var(--text)]">
                        {stop.customerName}
                      </p>
                      <p className="text-xs tabular-nums text-[var(--text-muted)]">
                        {stop.fieldName} · {formatDecareTR(stop.estimatedDecare)} da ·
                        ~{stop.estimatedHours} sa
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-10 shrink-0"
                      onClick={() => assignStop(stop)}
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      <span>Rotaya Ekle</span>
                    </Button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sag: Operator secimi + surukle-birak rota + kapasite uyarisi + harita */}
      <section className="space-y-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="plan-operator" className="text-xs font-semibold">
              Operatör:
            </label>
            <select
              id="plan-operator"
              value={selectedOperatorId}
              onChange={(e) => setSelectedOperatorId(e.target.value)}
              className="min-h-11 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)]"
            >
              {data.operators.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.name} ({(stopsByOp[op.id] ?? []).length} durak)
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {routeUrl ? (
              <a
                href={routeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
              >
                <Navigation className="size-4" aria-hidden="true" />
                <span>Google Maps Rota</span>
              </a>
            ) : null}
            <Button
              type="button"
              className="min-h-11"
              disabled={isSaving || !selectedOperatorId}
              onClick={handleSavePlan}
            >
              {isSaving ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="size-4" aria-hidden="true" />
              )}
              <span>Planı Kaydet</span>
            </Button>
          </div>
        </div>

        {/* Ozet metrikler */}
        <div className="grid grid-cols-3 gap-2.5 rounded-[12px] bg-[var(--surface-2)] p-3 text-center">
          <div>
            <p className="text-[11px] text-[var(--text-muted)]">Durak</p>
            <p className="text-base font-bold tabular-nums text-[var(--text)]">
              {capacity.stopCount} / {capacity.dailyCapacity}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-muted)]">Toplam Dönüm</p>
            <p className="text-base font-bold tabular-nums text-[var(--text)]">
              {formatDecareTR(capacity.totalDecare)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--text-muted)]">Tahmini Saat</p>
            <p className="text-base font-bold tabular-nums text-[var(--text)]">
              {capacity.totalEstimatedHours} / {capacity.dailyMaxHours}
            </p>
          </div>
        </div>

        {capacity.hasWarning ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-ink)]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="space-y-0.5">
              {capacity.warningMessages.map((msg) => (
                <p key={msg}>{msg}</p>
              ))}
            </div>
          </div>
        ) : null}

        {currentStops.length === 0 ? (
          <p className="rounded-[12px] border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
            Bu operatör için henüz durak eklenmedi. Sol listeden durak ekleyip
            sürükleyerek sıralayabilirsiniz.
          </p>
        ) : (
          <ol className="space-y-2">
            {currentStops.map((stop, idx) => (
              <li
                key={stop.key}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moveStop(dragIndex, idx);
                  setDragIndex(null);
                }}
                className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-3 shadow-xs"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <GripVertical
                    className="size-4 shrink-0 cursor-grab text-[var(--text-muted)]"
                    aria-hidden="true"
                  />
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-bold tabular-nums text-[var(--primary-ink)]">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[var(--text)]">
                      {stop.customerName} · {stop.fieldName}
                    </p>
                    <p className="text-xs tabular-nums text-[var(--text-muted)]">
                      {stop.region} · {formatDecareTR(stop.estimatedDecare)} da · ~
                      {stop.estimatedHours} sa
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  {stop.mapUrl ? (
                    <a
                      href={stop.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${stop.fieldName} yol tarifi`}
                      className="inline-flex size-9 items-center justify-center rounded-[10px] border border-[var(--border)] text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
                    >
                      <MapPin className="size-4" aria-hidden="true" />
                    </a>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={idx === 0}
                    aria-label="Yukarı taşı"
                    onClick={() => moveStop(idx, idx - 1)}
                  >
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={idx === currentStops.length - 1}
                    aria-label="Aşağı taşı"
                    onClick={() => moveStop(idx, idx + 1)}
                  >
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Rotadan çıkar"
                    onClick={() => removeStop(stop)}
                  >
                    <Trash2 className="size-4 text-[var(--danger)]" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
