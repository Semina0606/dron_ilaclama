"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  CalendarClock,
  CalendarPlus,
  Clock,
  Download,
  Loader2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  CancelAppointmentDialog,
  RescheduleAppointmentDialog,
} from "@/components/appointments/appointment-action-dialogs";
import { PortalAddFieldCard } from "@/components/portal/portal-add-field-card";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  canCustomerModifyAppointment,
  formatDateTR,
  formatDecareTR,
  getIstanbulTodayString,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import {
  cancelPortalAppointmentAction,
  createPortalAppointmentAction,
  reschedulePortalAppointmentAction,
} from "@/server/actions/portal-appointment.actions";
import type { AppointmentDTO } from "@/server/services/appointment.service";

export interface PortalFieldOption {
  id: string;
  name: string;
  areaDecare: string;
  cropType: string;
}

export interface PortalOrganizationOption {
  id: string;
  name: string;
  slug: string;
  managerName: string | null;
}

export interface PortalAppointmentsClientProps {
  organizations: PortalOrganizationOption[];
  defaultOrganizationId: string;
  fields: PortalFieldOption[];
  appointments: AppointmentDTO[];
  cancelCutoffHours: number;
}

function getStatusProps(status: AppointmentDTO["status"]) {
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

export function PortalAppointmentsClient({
  organizations,
  defaultOrganizationId,
  fields,
  appointments,
  cancelCutoffHours,
}: PortalAppointmentsClientProps) {
  const router = useRouter();
  const [organizationId, setOrganizationId] = useState(
    organizations.some((o) => o.id === defaultOrganizationId)
      ? defaultOrganizationId
      : (organizations[0]?.id ?? ""),
  );
  const [fieldList, setFieldList] = useState<PortalFieldOption[]>(fields);
  const [showAddField, setShowAddField] = useState(false);
  const [fieldId, setFieldId] = useState(fields[0]?.id ?? "");
  const [date, setDate] = useState(getIstanbulTodayString());
  const [timeSlot, setTimeSlot] = useState<AppointmentTimeSlotKey>("MORNING");
  const [serviceType, setServiceType] = useState("Dron İlaçlama");
  const [preferredNote, setPreferredNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<AppointmentDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AppointmentDTO | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    startTransition(async () => {
      const result = await createPortalAppointmentAction({
        organizationId,
        fieldId,
        date,
        timeSlot,
        serviceType,
        preferredNote,
      });

      if (!result.ok) {
        setFormError(result.error.message);
        toast.error(result.error.message);
        return;
      }

      setPreferredNote("");
      toast.success("Randevu talebiniz alındı ve onaya gönderildi.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Yeni Randevu Talebi Formu */}
      <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] sm:p-6">
        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary-ink)]">
            <CalendarPlus className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--text)]">
              Yeni Randevu Talebi Oluştur
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Tarlanızı ve uygun zaman dilimini seçin; ekip onayladığında e-posta ile bilgilendirilirsiniz.
            </p>
          </div>
        </div>

        {fieldList.length === 0 ? (
          <PortalAddFieldCard
            onFieldAdded={(created) => {
              setFieldList((prev) => [...prev, created]);
              setFieldId(created.id);
              router.refresh();
            }}
          />
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {showAddField ? (
              <PortalAddFieldCard
                title="Yeni Tarla Ekle"
                onFieldAdded={(created) => {
                  setFieldList((prev) => [...prev, created]);
                  setFieldId(created.id);
                  setShowAddField(false);
                  router.refresh();
                }}
              />
            ) : null}

            {formError ? (
              <div
                role="alert"
                className="rounded-[12px] border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm font-medium text-[var(--danger-ink)]"
              >
                {formError}
              </div>
            ) : null}

            <div className="grid gap-3.5 sm:grid-cols-2">
              {organizations.length > 0 ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="portal-org" className="block text-sm font-semibold text-[var(--text)]">
                    Hizmet Alınacak Yönetici / Şirket *
                  </label>
                  <select
                    id="portal-org"
                    value={organizationId}
                    onChange={(e) => setOrganizationId(e.target.value)}
                    disabled={isPending}
                    required
                    className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
                  >
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                        {org.managerName ? ` — ${org.managerName}` : ""}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-[var(--text-muted)]">
                    Talebiniz yalnızca seçtiğiniz yöneticiye iletilir; diğer şirketler göremez.
                  </p>
                </div>
              ) : null}

              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="portal-field" className="block text-sm font-semibold text-[var(--text)]">
                    Tarla *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAddField((prev) => !prev)}
                    className="text-xs font-semibold text-[var(--primary)] hover:underline"
                  >
                    {showAddField ? "Tarla formunu kapat" : "+ Yeni tarla ekle"}
                  </button>
                </div>
                <select
                  id="portal-field"
                  value={fieldId}
                  onChange={(e) => setFieldId(e.target.value)}
                  disabled={isPending}
                  required
                  className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
                >
                  {fieldList.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} — {f.cropType} ({formatDecareTR(f.areaDecare)} dönüm)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-date" className="block text-sm font-semibold text-[var(--text)]">
                  Tercih Edilen Tarih *
                </label>
                <Input
                  id="portal-date"
                  type="date"
                  min={getIstanbulTodayString()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={isPending}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="portal-slot" className="block text-sm font-semibold text-[var(--text)]">
                  Zaman Dilimi *
                </label>
                <select
                  id="portal-slot"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value as AppointmentTimeSlotKey)}
                  disabled={isPending}
                  className="min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
                >
                  {(Object.keys(TIME_SLOT_CONFIG) as AppointmentTimeSlotKey[]).map((key) => (
                    <option key={key} value={key}>
                      {TIME_SLOT_CONFIG[key].label} ({TIME_SLOT_CONFIG[key].rangeLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="portal-service" className="block text-sm font-semibold text-[var(--text)]">
                  Hizmet Türü
                </label>
                <Input
                  id="portal-service"
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  disabled={isPending}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="portal-note" className="block text-sm font-semibold text-[var(--text)]">
                  Not (isteğe bağlı)
                </label>
                <Textarea
                  id="portal-note"
                  rows={2}
                  value={preferredNote}
                  onChange={(e) => setPreferredNote(e.target.value)}
                  placeholder="İlaç/ürün bilgisi veya tarla giriş notu"
                  disabled={isPending}
                  className="rounded-[12px] border-[var(--control-border)] bg-[var(--surface)]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                <span>{isPending ? "Gönderiliyor..." : "Randevu Talebi Gönder"}</span>
              </Button>
            </div>
          </form>
        )}
      </section>

      {/* Randevu Listesi */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[var(--text)]">Randevu Geçmişim</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Randevudan en az {cancelCutoffHours} saat öncesine kadar erteleme veya iptal yapabilirsiniz.
          </p>
        </div>

        {appointments.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Henüz randevunuz yok"
            description="Yukarıdaki formdan tarlanızı seçip ilk ilaçlama randevunuzu talep edebilirsiniz."
          />
        ) : (
          <div className="space-y-3">
            {appointments.map((appt) => {
              const badge = getStatusProps(appt.status);
              const slot = TIME_SLOT_CONFIG[appt.timeSlot];
              const canModify =
                (appt.status === "PENDING" || appt.status === "APPROVED") &&
                canCustomerModifyAppointment({
                  date: appt.date,
                  timeSlot: appt.timeSlot,
                  cutoffHours: cancelCutoffHours,
                });

              return (
                <article
                  key={appt.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
                >
                  <div className="space-y-1">
                    <StatusBadge variant={badge.variant} label={badge.label} />
                    <p className="text-base font-bold text-[var(--text)]">
                      {formatDateTR(appt.date)} · {slot.label} ({slot.rangeLabel})
                    </p>
                    <p className="text-sm text-[var(--text-muted)]">
                      {appt.fieldName ?? "Tarla"} · {appt.serviceType} ·{" "}
                      <span className="tabular-nums">
                        {formatDecareTR(appt.estimatedDecare)} dönüm
                      </span>
                    </p>
                    {appt.cancelReason ? (
                      <p className="text-xs font-medium text-[var(--danger-ink)]">
                        İptal nedeni: {appt.cancelReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {appt.status === "APPROVED" ? (
                      <a
                        href={`/api/appointments/${appt.id}/ics`}
                        download
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary-ink)]"
                      >
                        <Download className="size-4" aria-hidden="true" />
                        <span>Takvime Ekle (.ics)</span>
                      </a>
                    ) : null}

                    {canModify ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setRescheduleTarget(appt)}
                        >
                          <Clock className="size-4" aria-hidden="true" />
                          <span>Ertele</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setCancelTarget(appt)}
                          className="text-[var(--danger-ink)]"
                        >
                          <XCircle className="size-4" aria-hidden="true" />
                          <span>İptal Et</span>
                        </Button>
                      </>
                    ) : appt.status === "PENDING" || appt.status === "APPROVED" ? (
                      <span className="text-xs text-[var(--text-muted)]">
                        Değişiklik süresi geçti ({cancelCutoffHours} saat)
                      </span>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <RescheduleAppointmentDialog
        appointment={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onDone={() => router.refresh()}
        onSubmitCustom={(payload) => reschedulePortalAppointmentAction(payload)}
      />

      <CancelAppointmentDialog
        appointment={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onDone={() => router.refresh()}
        onSubmitCustom={(payload) => cancelPortalAppointmentAction(payload)}
      />
    </div>
  );
}
