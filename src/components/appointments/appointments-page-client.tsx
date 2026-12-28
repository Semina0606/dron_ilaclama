"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import {
  CalendarClock,
  CalendarOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRainWind,
  Download,
  Navigation,
  PlaneTakeoff,
  Plus,
  UserPlus,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  BlockedDatesDialog,
  CancelAppointmentDialog,
  RescheduleAppointmentDialog,
} from "@/components/appointments/appointment-action-dialogs";
import {
  AppointmentFormDialog,
  type SelectCustomerOption,
} from "@/components/appointments/appointment-form-dialog";
import { WeatherPostponeDialog } from "@/components/weather/weather-postpone-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { StatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTR, formatDecareTR, TIME_SLOT_CONFIG } from "@/lib/date";
import { formatPhoneTR } from "@/lib/format";
import {
  approveAppointmentAction,
  convertLeadToCustomerAction,
} from "@/server/actions/appointment.actions";
import type { Role } from "@/server/dal/guards";
import type {
  AppointmentDTO,
  BlockedDateDTO,
} from "@/server/services/appointment.service";
import type { AppointmentListResult } from "@/server/services/appointment-query.service";

const LazyAppointmentsCalendar = dynamic(
  () => import("@/components/appointments/appointments-calendar"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[460px] w-full rounded-[var(--radius-card)]" />,
  },
);

const VIEW_OPTIONS = [
  { value: "list", label: "Liste" },
  { value: "calendar", label: "Takvim" },
] as const;

function getStatusBadgeProps(status: AppointmentDTO["status"]) {
  switch (status) {
    case "APPROVED":
      return { variant: "completed" as const, label: "Onaylandı" };
    case "COMPLETED":
      return { variant: "paid" as const, label: "Tamamlandı" };
    case "CANCELLED":
      return { variant: "overdue" as const, label: "İptal Edildi" };
    default:
      return { variant: "pending" as const, label: "Onay Bekliyor" };
  }
}

export interface AppointmentsPageClientProps {
  listData: AppointmentListResult;
  calendarItems: AppointmentDTO[];
  blockedDates: BlockedDateDTO[];
  customers: SelectCustomerOption[];
  initialView: "list" | "calendar";
  initialStatus: string;
  initialMonth: string;
  openNewOnLoad: boolean;
  userRole: Role;
}

export function AppointmentsPageClient({
  listData,
  calendarItems,
  blockedDates,
  customers,
  initialView,
  initialStatus,
  initialMonth,
  openNewOnLoad,
  userRole,
}: AppointmentsPageClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<"list" | "calendar">(initialView);
  const [createOpen, setCreateOpen] = useState(openNewOnLoad);
  const [blockedOpen, setBlockedOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentDTO | null>(null);
  const [weatherPostponeTarget, setWeatherPostponeTarget] =
    useState<AppointmentDTO | null>(() => {
      const postponeId = searchParams.get("postpone");
      if (!postponeId) return null;
      return listData.items.find((a) => a.id === postponeId) ?? null;
    });
  const [cancelTarget, setCancelTarget] = useState<AppointmentDTO | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function updateQuery(updates: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    router.push(`/dashboard/appointments?${params.toString()}`);
  }

  function handleApprove(id: string) {
    setBusyId(id);
    startTransition(async () => {
      const res = await approveAppointmentAction({ id });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Randevu onaylandı.");
      router.refresh();
    });
  }

  function handleConvertLead(id: string) {
    setBusyId(id);
    startTransition(async () => {
      const res = await convertLeadToCustomerAction({ appointmentId: id });
      setBusyId(null);
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success(
        res.data.createdNewCustomer
          ? "Talep yeni müşteri kaydına dönüştürüldü."
          : "Talep mevcut müşteriye bağlandı.",
      );
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Randevular"
        description="Günlük/dilimlik dron ilaçlama randevuları, onay akışı ve kapalı gün yönetimi."
        badge={
          listData.pendingCount > 0 ? (
            <Badge variant="secondary" className="tabular-nums">
              {listData.pendingCount} onay bekliyor
            </Badge>
          ) : null
        }
        actions={
          <>
            <Link
              href="/dashboard/appointments/plan"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-ink)]"
            >
              <Navigation className="size-4" aria-hidden="true" />
              <span>Gün Planı & Rota</span>
            </Link>
            <Button type="button" variant="outline" onClick={() => setBlockedOpen(true)}>
              <CalendarOff className="size-4" aria-hidden="true" />
              <span>Kapalı Günler ({blockedDates.length})</span>
            </Button>
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              <span>Yeni Randevu</span>
            </Button>
          </>
        }
      />

      {/* Gorunum ve Statu Filtresi */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]">
        <SegmentedControl
          ariaLabel="Görünüm seçimi"
          options={VIEW_OPTIONS}
          value={view}
          onChange={(next) => {
            setView(next);
            updateQuery({ view: next });
          }}
        />

        {view === "list" ? (
          <select
            aria-label="Randevu durumu filtresi"
            value={initialStatus}
            onChange={(e) =>
              updateQuery({ status: e.target.value || null, page: null })
            }
            className="min-h-11 rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="">Tüm Durumlar</option>
            <option value="PENDING">Onay Bekliyor</option>
            <option value="APPROVED">Onaylandı</option>
            <option value="COMPLETED">Tamamlandı</option>
            <option value="CANCELLED">İptal Edildi</option>
          </select>
        ) : null}
      </div>

      {view === "calendar" ? (
        <LazyAppointmentsCalendar
          yearMonth={initialMonth}
          appointments={calendarItems}
          blockedDates={blockedDates}
          onChangeMonth={(nextMonth) => updateQuery({ view: "calendar", month: nextMonth })}
        />
      ) : listData.items.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Randevu bulunamadı"
          description="Yeni randevu planlayabilir veya müşterilerinizin portal/herkese açık formdan talep göndermesini bekleyebilirsiniz."
          actionLabel="Yeni Randevu Planla"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {listData.items.map((item) => {
            const badge = getStatusBadgeProps(item.status);
            const slot = TIME_SLOT_CONFIG[item.timeSlot];
            const isBusy = busyId === item.id;

            return (
              <article
                key={item.id}
                className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)] sm:p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge variant={badge.variant} label={badge.label} />
                      <span className="rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                        {item.source === "PUBLIC"
                          ? "Web Talebi"
                          : item.source === "PORTAL"
                            ? "Müşteri Portalı"
                            : "Yönetim"}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[var(--text)]">
                      {item.customerId ? (
                        <Link
                          href={`/dashboard/customers/${item.customerId}`}
                          className="hover:text-[var(--primary-ink)] hover:underline"
                        >
                          {item.customerName}
                        </Link>
                      ) : (
                        item.customerName
                      )}
                    </h3>
                    <p className="text-sm text-[var(--text-muted)]">
                      <span className="font-semibold tabular-nums text-[var(--text)]">
                        {formatDateTR(item.date)}
                      </span>{" "}
                      · {slot.label} ({slot.rangeLabel}) ·{" "}
                      <span className="tabular-nums">
                        {formatDecareTR(item.estimatedDecare)} dönüm
                      </span>{" "}
                      · {item.serviceType}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {formatPhoneTR(item.customerPhone)} ·{" "}
                      {item.fieldName ? `${item.fieldName} (${item.customerRegion})` : item.customerRegion}
                    </p>
                    {item.preferredNote ? (
                      <p className="text-xs text-[var(--text)]">Not: {item.preferredNote}</p>
                    ) : null}
                    {item.cancelReason ? (
                      <p className="text-xs font-medium text-[var(--danger-ink)]">
                        İptal nedeni: {item.cancelReason}
                      </p>
                    ) : null}
                  </div>

                  {/* Tek tik aksiyonlar */}
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.customerId && item.source === "PUBLIC" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleConvertLead(item.id)}
                      >
                        <UserPlus className="size-4" aria-hidden="true" />
                        <span>Müşteriye Dönüştür</span>
                      </Button>
                    ) : null}

                    {item.status === "PENDING" ? (
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleApprove(item.id)}
                      >
                        <Check className="size-4" aria-hidden="true" />
                        <span>Onayla</span>
                      </Button>
                    ) : null}

                    {item.status === "APPROVED" ? (
                      <>
                        {userRole === "ADMIN" ? (
                          <Link
                            href={`/dashboard/operations?appointmentId=${item.id}`}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--primary)] px-3.5 text-xs font-semibold text-[var(--on-primary)] hover:opacity-90"
                          >
                            <PlaneTakeoff className="size-3.5" aria-hidden="true" />
                            <span>Operasyona Dönüştür</span>
                          </Link>
                        ) : null}
                        <a
                          href={`/api/appointments/${item.id}/ics`}
                          download
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-ink)]"
                        >
                          <Download className="size-3.5" aria-hidden="true" />
                          <span>.ics</span>
                        </a>
                      </>
                    ) : null}

                    {item.status === "PENDING" || item.status === "APPROVED" ? (
                      <>
                        {userRole === "ADMIN" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => setWeatherPostponeTarget(item)}
                          >
                            <CloudRainWind className="size-4 text-[var(--danger)]" aria-hidden="true" />
                            <span>Hava Ertele</span>
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => setRescheduleTarget(item)}
                        >
                          <Clock className="size-4" aria-hidden="true" />
                          <span>Ertele</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => setCancelTarget(item)}
                          className="text-[var(--danger-ink)]"
                        >
                          <XCircle className="size-4" aria-hidden="true" />
                          <span>İptal</span>
                        </Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm">
            <span className="tabular-nums text-[var(--text-muted)]">
              Sayfa {listData.page} / {listData.totalPages} ({listData.total} randevu)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={listData.page <= 1}
                onClick={() => updateQuery({ page: String(listData.page - 1) })}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                <span>Önceki</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={listData.page >= listData.totalPages}
                onClick={() => updateQuery({ page: String(listData.page + 1) })}
              >
                <span>Sonraki</span>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <AppointmentFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        customers={customers}
        onCreated={() => router.refresh()}
      />

      <RescheduleAppointmentDialog
        appointment={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onDone={() => router.refresh()}
      />

      <WeatherPostponeDialog
        appointment={weatherPostponeTarget}
        onOpenChange={(open) => !open && setWeatherPostponeTarget(null)}
        onDone={() => router.refresh()}
      />

      <CancelAppointmentDialog
        appointment={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onDone={() => router.refresh()}
      />

      <BlockedDatesDialog
        open={blockedOpen}
        onOpenChange={setBlockedOpen}
        blockedDates={blockedDates}
        isAdmin={userRole === "ADMIN"}
        onChanged={() => router.refresh()}
      />
    </div>
  );
}
