"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Edit3,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  PlaneTakeoff,
  Plus,
  ReceiptText,
  Sprout,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { AddReceivableDialog } from "@/components/customers/add-receivable-dialog";
import { CustomerFormDialog } from "@/components/customers/customer-form-dialog";
import { CustomerKvkkCard } from "@/components/customers/customer-kvkk-card";
import { CustomerPriceOverridesSection } from "@/components/customers/customer-price-overrides-section";
import { CustomerStatementSection } from "@/components/customers/customer-statement-section";
import { FieldFormDialog } from "@/components/customers/field-form-dialog";
import { FieldSprayTimelineSection } from "@/components/customers/field-spray-timeline-section";
import { PortalInviteDialog } from "@/components/customers/portal-invite-dialog";
import { OPERATION_STATUS_BADGE } from "@/components/operations/operation-status-helpers";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { MoneyText } from "@/components/shared/money-text";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatDateTR,
  formatDateTimeTR,
  formatDecareTR,
  TIME_SLOT_CONFIG,
} from "@/lib/date";
import { formatPhoneTR } from "@/lib/format";
import { deleteFieldAction } from "@/server/actions/customer.actions";
import type { Role } from "@/server/dal/guards";
import type {
  CustomerDetailDTO,
  FieldDTO,
} from "@/server/services/customer.service";
import type { CustomerStatementDTO } from "@/server/services/finance-reports.service";
import type { OperationDTO } from "@/server/services/operation-types";
import type { CustomerPriceOverrideDTO } from "@/server/services/pricing.service";
import type { FieldSprayHistoryDTO } from "@/server/services/spray-log.service";

function buildMapUrl(field: FieldDTO): string | null {
  if (field.lat && field.lng) {
    return `https://www.google.com/maps?q=${encodeURIComponent(`${field.lat},${field.lng}`)}`;
  }
  if (field.locationText.trim()) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(field.locationText.trim())}`;
  }
  return null;
}

function getAppointmentStatusProps(status: string) {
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

export function CustomerDetailClient({
  customer,
  userRole,
  operations,
  priceOverrides,
  statement,
  fieldHistories,
  todayStr,
}: {
  customer: CustomerDetailDTO;
  userRole: Role;
  operations: OperationDTO[];
  priceOverrides: CustomerPriceOverrideDTO[];
  statement: CustomerStatementDTO | null;
  fieldHistories: FieldSprayHistoryDTO[];
  todayStr: string;
}) {
  const isAdmin = userRole === "ADMIN";
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [receivableOpen, setReceivableOpen] = useState(false);
  const [fieldDialogOpen, setFieldDialogOpen] = useState(false);
  const [editingField, setEditingField] = useState<FieldDTO | null>(null);
  const [deletingField, setDeletingField] = useState<FieldDTO | null>(null);
  const [isDeletingField, startDeletingField] = useTransition();

  function handleConfirmDeleteField() {
    if (!deletingField) return;
    startDeletingField(async () => {
      const result = await deleteFieldAction({
        id: deletingField.id,
        customerId: customer.id,
      });
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success("Tarla kaydı kaldırıldı.");
      setDeletingField(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-5">
      <Link
        href="/dashboard/customers"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        <span>Müşterilere Dön</span>
      </Link>

      <PageHeader
        title={customer.fullName}
        description={`${formatPhoneTR(customer.phone)} · ${customer.region}`}
        badge={
          customer.hasPortalAccess ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--info-soft)] px-3 py-1 text-xs font-semibold text-[var(--info-ink)]">
              <UserCheck className="size-3.5" aria-hidden="true" />
              Portal Aktif
            </span>
          ) : null
        }
        actions={
          <>
            <a
              href={`tel:${customer.phone}`}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
            >
              <Phone className="size-4" aria-hidden="true" />
              <span>Ara</span>
            </a>
            <a
              href={`https://wa.me/${customer.phone.replace(/\D/g, "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
            {isAdmin ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setReceivableOpen(true)}
              >
                <ReceiptText className="size-4" aria-hidden="true" />
                <span>Alacak Ekle</span>
              </Button>
            ) : null}
            {isAdmin ? (
              <Link
                href={`/dashboard/operations?new=1`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
              >
                <PlaneTakeoff className="size-4" aria-hidden="true" />
                <span>Operasyon</span>
              </Link>
            ) : null}
            {!customer.hasPortalAccess ? (
              <Button type="button" variant="outline" onClick={() => setInviteOpen(true)}>
                <Mail className="size-4" aria-hidden="true" />
                <span>Portala Davet Et</span>
              </Button>
            ) : null}
            <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
              <Edit3 className="size-4" aria-hidden="true" />
              <span>Düzenle</span>
            </Button>
            <Button
              type="button"
              onClick={() => {
                setEditingField(null);
                setFieldDialogOpen(true);
              }}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Tarla Ekle</span>
            </Button>
          </>
        }
      />

      <Tabs defaultValue="genel" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 rounded-[14px] bg-[var(--surface-2)] p-1">
          <TabsTrigger value="genel">Genel</TabsTrigger>
          <TabsTrigger value="tarlalar">Tarlalar ({customer.fields.length})</TabsTrigger>
          <TabsTrigger value="randevular">
            Randevular ({customer.appointments.length})
          </TabsTrigger>
          <TabsTrigger value="operasyonlar">
            Operasyonlar ({operations.length})
          </TabsTrigger>
          {isAdmin ? (
            <TabsTrigger value="ozel-fiyat">
              Özel Fiyat ({priceOverrides.length})
            </TabsTrigger>
          ) : null}
          {isAdmin ? <TabsTrigger value="odemeler">Ödemeler</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="genel">
          <div className="grid gap-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)] sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Telefon
              </p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--text)]">
                {formatPhoneTR(customer.phone)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                E-posta
              </p>
              <p className="mt-1 text-sm text-[var(--text)]">
                {customer.userEmail ?? customer.email ?? "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Toplam Tarla / Alan
              </p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-[var(--text)]">
                {customer.fieldCount} tarla · {formatDecareTR(customer.totalDecare)} dönüm
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                KVKK Onayı / Hatırlatma
              </p>
              <p className="mt-1 text-sm text-[var(--text)]">
                {customer.consentAt ? formatDateTimeTR(customer.consentAt) : "Bekleniyor"} ·{" "}
                {customer.reminderOptOut ? "Hatırlatma Kapalı" : "Hatırlatma Açık"}
              </p>
            </div>
            {customer.pendingInviteExpiresAt && !customer.hasPortalAccess ? (
              <div className="rounded-[12px] bg-[var(--accent-soft)] px-3.5 py-2.5 text-sm text-[var(--accent-ink)] sm:col-span-2">
                Bekleyen portal daveti var (son geçerlilik:{" "}
                {formatDateTimeTR(customer.pendingInviteExpiresAt)}).
              </div>
            ) : null}
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Etiketler & Notlar
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {customer.tags.length > 0 ? (
                  customer.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--primary-ink)]"
                    >
                      {tag}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[var(--text-muted)]">Etiket yok</span>
                )}
              </div>
              {customer.notes ? (
                <p className="mt-2 whitespace-pre-wrap text-sm text-[var(--text)]">
                  {customer.notes}
                </p>
              ) : null}
            </div>
            {isAdmin ? (
              <CustomerKvkkCard
                customerId={customer.id}
                customerName={customer.fullName}
              />
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="tarlalar">
          {customer.fields.length === 0 ? (
            <EmptyState
              icon={Sprout}
              title="Henüz tarla eklenmemiş"
              description="Bu müşteriye ait tarla parsellerini, dönüm ve hassas komşu notlarını ekleyin."
              actionLabel="İlk Tarlayı Ekle"
              onAction={() => {
                setEditingField(null);
                setFieldDialogOpen(true);
              }}
            />
          ) : (
            <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              {customer.fields.map((field) => {
                const mapUrl = buildMapUrl(field);
                const fieldHistory = fieldHistories.find((h) => h.fieldId === field.id);
                return (
                  <article
                    key={field.id}
                    className="space-y-3 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[var(--text)]">{field.name}</h3>
                        <p className="text-sm text-[var(--text-muted)]">
                          {field.cropType} ·{" "}
                          <span className="font-semibold tabular-nums text-[var(--text)]">
                            {formatDecareTR(field.areaDecare)} dönüm
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`${field.name} düzenle`}
                          onClick={() => {
                            setEditingField(field);
                            setFieldDialogOpen(true);
                          }}
                        >
                          <Edit3 className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`${field.name} sil`}
                          onClick={() => setDeletingField(field)}
                        >
                          <Trash2 className="size-4 text-[var(--danger)]" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    {field.locationText || (field.lat && field.lng) ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--text-muted)]">
                        <span className="flex items-center gap-1.5">
                          <MapPin className="size-4 shrink-0" aria-hidden="true" />
                          <span>
                            {field.locationText || `${field.lat}, ${field.lng}`}
                          </span>
                        </span>
                        {mapUrl ? (
                          <a
                            href={mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[var(--primary-ink)] underline underline-offset-4"
                          >
                            <span>Haritada Aç</span>
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                          </a>
                        ) : null}
                      </div>
                    ) : null}

                    {field.sensitiveNeighborNote ? (
                      <div className="flex items-start gap-2 rounded-[12px] bg-[var(--accent-soft)] px-3 py-2.5 text-xs font-semibold text-[var(--accent-ink)]">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <span>Hassas Komşu Uyarısı: {field.sensitiveNeighborNote}</span>
                      </div>
                    ) : null}

                    {fieldHistory?.preHarvestAlert ? (
                      <div className="flex items-start gap-2 rounded-[12px] bg-[var(--info-soft)] px-3 py-2.5 text-xs font-semibold text-[var(--info-ink)]">
                        <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <span>
                          Hasat Öncesi Bekleme: {fieldHistory.preHarvestAlert.productName} (
                          {fieldHistory.preHarvestAlert.remainingDays} gün kaldı ·{" "}
                          {formatDateTR(fieldHistory.preHarvestAlert.safeAfterDate)})
                        </span>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <FieldSprayTimelineSection histories={fieldHistories} />
            </div>
          )}
        </TabsContent>

        <TabsContent value="randevular">
          {customer.appointments.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="Henüz randevu yok"
              description="Bu müşteri için planlanan ilaçlama randevuları burada listelenir."
            />
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
              {customer.appointments.map((appt) => {
                const badge = getAppointmentStatusProps(appt.status);
                return (
                  <div
                    key={appt.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-[var(--text)]">
                        {formatDateTR(appt.date)} · {TIME_SLOT_CONFIG[appt.timeSlot].label}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        {appt.fieldName ?? "Tarla belirtilmedi"} · {appt.serviceType} ·{" "}
                        <span className="tabular-nums">
                          {formatDecareTR(appt.estimatedDecare)} dönüm
                        </span>
                      </p>
                      {appt.cancelReason ? (
                        <p className="mt-1 text-xs text-[var(--danger-ink)]">
                          İptal nedeni: {appt.cancelReason}
                        </p>
                      ) : null}
                    </div>
                    <StatusBadge variant={badge.variant} label={badge.label} />
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="operasyonlar">
          {operations.length === 0 ? (
            <EmptyState
              icon={Sprout}
              title="Henüz operasyon kaydı yok"
              description="Bu müşteri için oluşturulan ilaçlama operasyonları burada listelenir."
              actionLabel={isAdmin ? "Operasyonlara Git" : undefined}
              actionHref={isAdmin ? "/dashboard/operations?new=1" : undefined}
            />
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)]">
              {operations.map((op) => {
                const badge = OPERATION_STATUS_BADGE[op.status];
                return (
                  <div
                    key={op.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-4"
                  >
                    <div>
                      <p className="text-sm font-bold text-[var(--text)]">
                        {formatDateTR(op.operationDate)} · {op.fieldName}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Operatör: {op.operatorName} ·{" "}
                        <span className="tabular-nums">
                          {formatDecareTR(op.sprayedDecare)} dönüm
                        </span>{" "}
                        · <span className="tabular-nums">{op.durationHours} sa</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {isAdmin && op.pricing ? (
                        <MoneyText amount={op.pricing.totalAmount} size="md" align="right" />
                      ) : null}
                      <StatusBadge variant={badge.variant} label={badge.label} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        {isAdmin ? (
          <TabsContent value="ozel-fiyat">
            <CustomerPriceOverridesSection
              customerId={customer.id}
              overrides={priceOverrides}
              onChanged={() => router.refresh()}
            />
          </TabsContent>
        ) : null}

        {isAdmin && statement ? (
          <TabsContent value="odemeler">
            <CustomerStatementSection
              statement={statement}
              todayStr={todayStr}
              onChanged={() => router.refresh()}
            />
          </TabsContent>
        ) : null}
      </Tabs>

      <CustomerFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customer={customer}
        onSaved={() => router.refresh()}
      />

      {isAdmin ? (
        <AddReceivableDialog
          open={receivableOpen}
          onOpenChange={setReceivableOpen}
          customerId={customer.id}
          customerName={customer.fullName}
          onCreated={() => router.refresh()}
        />
      ) : null}

      <FieldFormDialog
        open={fieldDialogOpen}
        onOpenChange={setFieldDialogOpen}
        customerId={customer.id}
        field={editingField}
        onSaved={() => router.refresh()}
      />

      <PortalInviteDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        customerId={customer.id}
        customerName={customer.fullName}
        initialEmail={customer.email}
        onInvited={() => router.refresh()}
      />

      <ConfirmDialog
        open={Boolean(deletingField)}
        onOpenChange={(open) => !open && setDeletingField(null)}
        title="Tarlayı kaldır"
        description={`"${deletingField?.name ?? ""}" tarla kaydı arşivlenecek (soft delete).`}
        confirmLabel="Evet, Kaldır"
        loading={isDeletingField}
        onConfirm={handleConfirmDeleteField}
      />
    </div>
  );
}
