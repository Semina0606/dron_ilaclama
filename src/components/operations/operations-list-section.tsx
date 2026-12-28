"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Crosshair,
  Edit3,
  FileText,
  MoreHorizontal,
  Play,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { CompleteOperationSheet } from "@/components/operations/complete-operation-sheet";
import { OperationCancelDialog } from "@/components/operations/operation-cancel-dialog";
import { OperationTotalEditDialog } from "@/components/operations/operation-total-edit-dialog";
import {
  CHEMICAL_SUPPLIER_LABELS,
  DUE_TYPE_LABELS,
  OPERATION_STATUS_BADGE,
} from "@/components/operations/operation-status-helpers";
import { OperatorFieldDialog } from "@/components/operations/operator-field-dialog";
import { SprayLogSheet } from "@/components/operations/spray-log-sheet";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import {
  resolveCropFollowUpDays,
  type CropFollowUpTemplate,
} from "@/lib/day-plan-utils";
import { PRICING_MODEL_LABELS } from "@/lib/pricing";
import { startOperationAction } from "@/server/actions/operation.actions";
import type { Role } from "@/server/dal/guards";
import type {
  OperationCustomerOption,
  OperationListResult,
  OperationOperatorOption,
} from "@/server/services/operation-query.service";
import type { OperationDTO } from "@/server/services/operation-types";

const FILTER_SELECT_CLASS =
  "min-h-11 rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]";

export interface OperationsListSectionProps {
  listData: OperationListResult;
  customers: OperationCustomerOption[];
  operators: OperationOperatorOption[];
  cropTemplates?: CropFollowUpTemplate[];
  userRole: Role;
  filters: {
    customerId: string;
    operatorId: string;
    status: string;
    dateFrom: string;
    dateTo: string;
  };
  onUpdateQuery: (updates: Record<string, string | null>) => void;
  onEditOperation: (op: OperationDTO) => void;
  onOpenNew: () => void;
  onRefresh: () => void;
}

export function OperationsListSection({
  listData,
  customers,
  operators,
  cropTemplates = [],
  userRole,
  filters,
  onUpdateQuery,
  onEditOperation,
  onOpenNew,
  onRefresh,
}: OperationsListSectionProps) {
  const isAdmin = userRole === "ADMIN";
  const [fieldTarget, setFieldTarget] = useState<OperationDTO | null>(null);
  const [sprayLogTarget, setSprayLogTarget] = useState<OperationDTO | null>(null);
  const [completeTarget, setCompleteTarget] = useState<OperationDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OperationDTO | null>(null);
  const [totalEditTarget, setTotalEditTarget] = useState<OperationDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handleStart(op: OperationDTO) {
    setBusyId(op.id);
    startTransition(async () => {
      const res = await startOperationAction({ id: op.id });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Operasyon başlatıldı.");
      onRefresh();
    });
  }

  return (
    <div className="space-y-4">
      {/* Filtre cubugu */}
      <div className="grid grid-cols-1 gap-2.5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:grid-cols-2 lg:grid-cols-5">
        <select
          aria-label="Durum filtresi"
          value={filters.status}
          onChange={(e) =>
            onUpdateQuery({ status: e.target.value === "ALL" ? null : e.target.value, page: "1" })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="ALL">Tüm Durumlar</option>
          <option value="PLANNED">Planlandı</option>
          <option value="IN_PROGRESS">Devam Ediyor</option>
          <option value="COMPLETED">Tamamlandı</option>
          <option value="CANCELLED">İptal Edildi</option>
        </select>

        <select
          aria-label="Müşteri filtresi"
          value={filters.customerId}
          onChange={(e) =>
            onUpdateQuery({ customerId: e.target.value === "ALL" ? null : e.target.value, page: "1" })
          }
          className={FILTER_SELECT_CLASS}
        >
          <option value="ALL">Tüm Müşteriler</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.fullName}
            </option>
          ))}
        </select>

        {isAdmin ? (
          <select
            aria-label="Operatör filtresi"
            value={filters.operatorId}
            onChange={(e) =>
              onUpdateQuery({ operatorId: e.target.value === "ALL" ? null : e.target.value, page: "1" })
            }
            className={FILTER_SELECT_CLASS}
          >
            <option value="ALL">Tüm Operatörler</option>
            {operators.map((op) => (
              <option key={op.id} value={op.id}>
                {op.name}
              </option>
            ))}
          </select>
        ) : null}

        <Input
          type="date"
          aria-label="Başlangıç tarihi"
          value={filters.dateFrom}
          onChange={(e) => onUpdateQuery({ dateFrom: e.target.value || null, page: "1" })}
        />

        <Input
          type="date"
          aria-label="Bitiş tarihi"
          value={filters.dateTo}
          onChange={(e) => onUpdateQuery({ dateTo: e.target.value || null, page: "1" })}
        />
      </div>

      {listData.items.length === 0 ? (
        <EmptyState
          icon={Crosshair}
          title="Gösterilecek operasyon bulunamadı"
          description={
            isAdmin
              ? "Filtre kriterlerinize uyan kayıt yok veya henüz yeni ilaçlama operasyonu oluşturulmadı."
              : "Size atanmış aktif bir ilaçlama operasyonu henüz bulunmuyor."
          }
          actionLabel={isAdmin ? "Yeni Operasyon Oluştur" : undefined}
          onAction={isAdmin ? onOpenNew : undefined}
        />
      ) : (
        <div className="space-y-3">
          {listData.items.map((op) => {
            const badge = OPERATION_STATUS_BADGE[op.status];
            const canMutate = op.status === "PLANNED" || op.status === "IN_PROGRESS";

            return (
              <article
                key={op.id}
                className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge variant={badge.variant} label={badge.label} />
                      <span className="text-xs font-semibold tabular-nums text-[var(--text-muted)]">
                        {formatDateTR(op.operationDate)}
                      </span>
                      <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                        {PRICING_MODEL_LABELS[op.pricingModel]}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[var(--text)]">
                      <Link
                        href={`/dashboard/customers/${op.customerId}`}
                        className="hover:text-[var(--primary-ink)] hover:underline"
                      >
                        {op.customerName}
                      </Link>{" "}
                      <span className="font-normal text-[var(--text-muted)]">
                        · {op.fieldName} ({op.fieldCropType})
                      </span>
                    </h3>

                    <p className="text-xs text-[var(--text-muted)]">
                      Operatör: <strong className="text-[var(--text)]">{op.operatorName}</strong> ·{" "}
                      <span className="tabular-nums font-semibold text-[var(--text)]">
                        {formatDecareTR(op.sprayedDecare)} dönüm
                      </span>{" "}
                      · <span className="tabular-nums">{op.durationHours} sa</span>
                      {op.travelHours ? (
                        <span className="tabular-nums"> (+{op.travelHours} sa yol)</span>
                      ) : null}{" "}
                      · {CHEMICAL_SUPPLIER_LABELS[op.chemicalSuppliedBy]} ·{" "}
                      {DUE_TYPE_LABELS[op.dueType]}
                      {op.paymentDueDate ? ` (${formatDateTR(op.paymentDueDate)})` : ""}
                    </p>

                    {op.sensitiveNeighborNote ? (
                      <div className="inline-flex items-center gap-1.5 rounded-[10px] bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-ink)]">
                        <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>Hassas Komşu: {op.sensitiveNeighborNote}</span>
                      </div>
                    ) : null}

                    {op.notes ? (
                      <p className="text-xs text-[var(--text)]">Not: {op.notes}</p>
                    ) : null}
                    {op.cancelReason ? (
                      <p className="text-xs font-medium text-[var(--danger-ink)]">
                        İptal nedeni: {op.cancelReason}
                      </p>
                    ) : null}
                  </div>

                  {/* Sag blok: ADMIN icin tutar + eylem menusu */}
                  <div className="flex items-center gap-3">
                    {isAdmin && op.pricing ? (
                      <div className="text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <MoneyText
                            amount={op.pricing.totalAmount}
                            size="lg"
                            align="right"
                            tone={op.status === "CANCELLED" ? "muted" : "default"}
                          />
                          {op.status !== "CANCELLED" ? (
                            <button
                              type="button"
                              onClick={() => setTotalEditTarget(op)}
                              aria-label="Genel toplamı düzenle"
                              title="Genel toplamı elle değiştir"
                              className="inline-flex size-11 items-center justify-center rounded-[var(--radius-input)] border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                            >
                              <Edit3 className="size-4" aria-hidden="true" />
                            </button>
                          ) : null}
                        </div>
                        <p className="text-[11px] tabular-nums text-[var(--text-muted)]">
                          KDV: <MoneyText amount={op.pricing.vatAmount} size="sm" className="text-[11px]" />
                        </p>
                      </div>
                    ) : null}

                    <DropdownMenu>
                      <DropdownMenuTrigger
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Operasyon eylemleri"
                            disabled={busyId === op.id}
                          />
                        }
                      >
                        <MoreHorizontal className="size-4" aria-hidden="true" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {op.status === "PLANNED" ? (
                          <DropdownMenuItem onClick={() => handleStart(op)}>
                            <Play className="size-4" aria-hidden="true" />
                            <span>Operasyonu Başlat</span>
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem onClick={() => setFieldTarget(op)}>
                          <Camera className="size-4" aria-hidden="true" />
                          <span>Saha Bilgileri & Fotoğraflar</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setSprayLogTarget(op)}>
                          <ClipboardList className="size-4" aria-hidden="true" />
                          <span>İlaçlama Kayıt Defteri</span>
                        </DropdownMenuItem>
                        {isAdmin && canMutate ? (
                          <DropdownMenuItem onClick={() => onEditOperation(op)}>
                            <Edit3 className="size-4" aria-hidden="true" />
                            <span>Düzenle</span>
                          </DropdownMenuItem>
                        ) : null}
                        {isAdmin && op.status !== "CANCELLED" && op.pricing ? (
                          <DropdownMenuItem onClick={() => setTotalEditTarget(op)}>
                            <Edit3 className="size-4" aria-hidden="true" />
                            <span>Genel Toplamı Düzenle</span>
                          </DropdownMenuItem>
                        ) : null}
                        {isAdmin ? (
                          <DropdownMenuItem
                            onClick={() =>
                              window.open(
                                `/api/pdf/operations/${op.id}`,
                                "_blank",
                                "noopener,noreferrer",
                              )
                            }
                          >
                            <FileText className="size-4" aria-hidden="true" />
                            <span>PDF Makbuz</span>
                          </DropdownMenuItem>
                        ) : null}
                        {canMutate ? (
                          <DropdownMenuItem onClick={() => setCompleteTarget(op)}>
                            <CheckCircle2 className="size-4" aria-hidden="true" />
                            <span>Tamamlandı İşaretle</span>
                          </DropdownMenuItem>
                        ) : null}
                        {isAdmin && op.status !== "CANCELLED" ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => setCancelTarget(op)}
                            >
                              <XCircle className="size-4" aria-hidden="true" />
                              <span>İptal Et</span>
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Sayfalama */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm">
            <span className="tabular-nums text-[var(--text-muted)]">
              Toplam <strong className="text-[var(--text)]">{listData.total}</strong>{" "}
              operasyon · Sayfa {listData.page} / {listData.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={listData.page <= 1}
                onClick={() => onUpdateQuery({ page: String(listData.page - 1) })}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                <span>Önceki</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={listData.page >= listData.totalPages}
                onClick={() => onUpdateQuery({ page: String(listData.page + 1) })}
              >
                <span>Sonraki</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <OperatorFieldDialog
        operation={fieldTarget}
        onOpenChange={(open) => !open && setFieldTarget(null)}
        onSaved={onRefresh}
      />

      <SprayLogSheet
        operation={sprayLogTarget}
        onOpenChange={(open) => !open && setSprayLogTarget(null)}
      />

      <CompleteOperationSheet
        operation={completeTarget}
        suggestedFollowUpDays={
          completeTarget
            ? resolveCropFollowUpDays(completeTarget.fieldCropType, cropTemplates)
            : null
        }
        onOpenChange={(open) => !open && setCompleteTarget(null)}
        onCompleted={onRefresh}
      />

      <OperationCancelDialog
        operation={cancelTarget}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        onSuccess={onRefresh}
      />

      <OperationTotalEditDialog
        operation={totalEditTarget}
        onOpenChange={(open) => !open && setTotalEditTarget(null)}
        onSaved={onRefresh}
      />
    </div>
  );
}
