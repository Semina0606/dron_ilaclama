"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  Navigation,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { CompleteOperationSheet } from "@/components/operations/complete-operation-sheet";
import { OPERATION_STATUS_BADGE } from "@/components/operations/operation-status-helpers";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import {
  resolveCropFollowUpDays,
  type CropFollowUpTemplate,
} from "@/lib/day-plan-utils";
import { startOperationAction } from "@/server/actions/operation.actions";
import type { OperatorDayPlanDTO } from "@/server/services/day-plan.service";
import type { OperationDTO } from "@/server/services/operation-types";

export function DayPlanOperatorMobile({
  plan,
  cropTemplates,
}: {
  plan: OperatorDayPlanDTO | null;
  cropTemplates: CropFollowUpTemplate[];
}) {
  const router = useRouter();
  const [completeTarget, setCompleteTarget] = useState<OperationDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (!plan || plan.stops.length === 0) {
    return (
      <EmptyState
        icon={Navigation}
        title="Seçili gün için atanmış durak yok"
        description="Yönetici tarafından size atanmış gün planı veya saha operasyonu burada kartlar halinde görünür."
      />
    );
  }

  function handleStart(operationId: string) {
    setBusyId(operationId);
    startTransition(async () => {
      const res = await startOperationAction({ id: operationId });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Operasyon başlatıldı.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-[var(--text)]">
            {formatDateTR(plan.date)} · {plan.stops.length} Durak
          </p>
          <p className="text-xs tabular-nums text-[var(--text-muted)]">
            Toplam {formatDecareTR(plan.capacity.totalDecare)} dönüm · Tahmini{" "}
            {plan.capacity.totalEstimatedHours} saat
          </p>
        </div>

        {plan.routeMapUrl ? (
          <a
            href={plan.routeMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--primary)] px-4 text-xs font-bold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
          >
            <Navigation className="size-4" aria-hidden="true" />
            <span>Tüm Rotayı Haritada Aç</span>
          </a>
        ) : null}
      </div>

      {plan.capacity.hasWarning ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[14px] bg-[var(--accent-soft)] px-4 py-3 text-xs font-semibold text-[var(--accent-ink)]"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5">
            {plan.capacity.warningMessages.map((msg) => (
              <p key={msg}>{msg}</p>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-3">
        {plan.stops.map((stop, idx) => {
          const op = stop.operation;
          const badge = op ? OPERATION_STATUS_BADGE[op.status] : null;
          return (
            <article
              key={stop.key}
              className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex size-7 items-center justify-center rounded-full bg-[var(--primary-soft)] text-xs font-bold tabular-nums text-[var(--primary-ink)]">
                      {idx + 1}
                    </span>
                    <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                      {stop.region}
                    </span>
                    {badge ? (
                      <StatusBadge variant={badge.variant} label={badge.label} />
                    ) : null}
                  </div>
                  <h3 className="text-base font-bold text-[var(--text)]">
                    {stop.customerName}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {stop.fieldName}
                    {stop.cropType ? ` (${stop.cropType})` : ""} ·{" "}
                    <span className="tabular-nums font-semibold text-[var(--text)]">
                      {formatDecareTR(stop.estimatedDecare)} dönüm
                    </span>{" "}
                    · <span className="tabular-nums">~{stop.estimatedHours} sa</span>
                  </p>
                </div>

                {stop.mapUrl ? (
                  <a
                    href={stop.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-1 rounded-[12px] border border-[var(--border)] px-3 text-xs font-semibold text-[var(--primary-ink)] hover:bg-[var(--primary-soft)]"
                  >
                    <MapPin className="size-4" aria-hidden="true" />
                    <span>Yol Tarifi</span>
                  </a>
                ) : null}
              </div>

              {stop.sensitiveNeighborNote ? (
                <div className="flex items-start gap-2 rounded-[10px] bg-[var(--accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-ink)]">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span>Hassas Komşu: {stop.sensitiveNeighborNote}</span>
                </div>
              ) : null}

              {op && (op.status === "PLANNED" || op.status === "IN_PROGRESS") ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {op.status === "PLANNED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-12 w-full text-sm font-bold"
                      disabled={busyId === op.id}
                      onClick={() => handleStart(op.id)}
                    >
                      <Play className="size-4" aria-hidden="true" />
                      <span>Başlat</span>
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    className="min-h-12 w-full text-sm font-bold"
                    disabled={busyId === op.id}
                    onClick={() => setCompleteTarget(op)}
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>Tamamla & Kayıt Gir</span>
                  </Button>
                </div>
              ) : null}
            </article>
          );
        })}
      </div>

      <CompleteOperationSheet
        operation={completeTarget}
        suggestedFollowUpDays={
          completeTarget
            ? resolveCropFollowUpDays(completeTarget.fieldCropType, cropTemplates)
            : null
        }
        onOpenChange={(open) => !open && setCompleteTarget(null)}
        onCompleted={() => router.refresh()}
      />
    </div>
  );
}
