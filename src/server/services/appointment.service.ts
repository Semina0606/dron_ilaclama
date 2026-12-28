import { db } from "@/lib/db";
import {
  canCustomerModifyAppointment,
  toDateOnlyString,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import { AppError } from "@/server/action";
import {
  assertDateAndCapacityInTx,
  notifyAppointmentStatus,
  runWithCapacityLock,
} from "@/server/services/appointment-capacity.service";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";

export type {
  AppointmentDTO,
  BlockedDateDTO,
} from "@/server/services/appointment-capacity.service";
export {
  assertDateAndCapacityInTx,
  runWithCapacityLock,
} from "@/server/services/appointment-capacity.service";

export async function createAppointmentRecord(params: {
  organizationId?: string;
  customerId: string | null;
  fieldId: string | null;
  dateStr: string;
  timeSlot: AppointmentTimeSlotKey;
  estimatedDecare: string;
  serviceType: string;
  status: "PENDING" | "APPROVED";
  source: "ADMIN" | "PORTAL" | "PUBLIC";
  preferredNote: string | null;
  leadFullName?: string | null;
  leadPhone?: string | null;
  leadEmail?: string | null;
  leadRegion?: string | null;
}) {
  const created = await runWithCapacityLock(async (tx) => {
    const targetDate = await assertDateAndCapacityInTx(tx, {
      dateStr: params.dateStr,
      timeSlot: params.timeSlot,
    });

    let resolvedOrgId = params.organizationId;

    if (params.customerId) {
      const cust = await tx.customer.findFirst({
        where: { id: params.customerId, deletedAt: null },
        select: { id: true, organizationId: true },
      });
      if (!cust) {
        throw new AppError("NOT_FOUND", "Seçilen müşteri kaydı bulunamadı.");
      }
      if (!resolvedOrgId) {
        resolvedOrgId = cust.organizationId;
      }
    }

    if (params.fieldId) {
      const field = await tx.field.findFirst({
        where: {
          id: params.fieldId,
          deletedAt: null,
          ...(params.customerId ? { customerId: params.customerId } : {}),
        },
        select: { id: true },
      });
      if (!field) {
        throw new AppError(
          "FORBIDDEN",
          "Seçilen tarla bu müşteriye ait değil veya bulunamadı.",
        );
      }
    }

    return tx.appointment.create({
      data: {
        ...(resolvedOrgId ? { organizationId: resolvedOrgId } : {}),
        customerId: params.customerId,
        fieldId: params.fieldId,
        date: targetDate,
        timeSlot: params.timeSlot,
        estimatedDecare: params.estimatedDecare,
        serviceType: params.serviceType,
        status: params.status,
        source: params.source,
        preferredNote: params.preferredNote,
        leadFullName: params.leadFullName ?? null,
        leadPhone: params.leadPhone ?? null,
        leadEmail: params.leadEmail ?? null,
        leadRegion: params.leadRegion ?? null,
      },
      select: {
        id: true,
        organizationId: true,
        date: true,
        timeSlot: true,
        status: true,
        leadFullName: true,
        leadEmail: true,
        customer: { select: { fullName: true, email: true, userId: true } },
        field: { select: { name: true } },
      },
    });
  });

  await notifyAppointmentStatus({
    organizationId: created.organizationId,
    to: created.customer?.email ?? created.leadEmail ?? null,
    customerName: created.customer?.fullName ?? created.leadFullName ?? "Müşteri",
    customerUserId: created.customer?.userId ?? null,
    appointmentId: created.id,
    status: created.status,
    dateStr: toDateOnlyString(created.date),
    timeSlot: created.timeSlot,
    fieldName: created.field?.name ?? null,
  });

  return created;
}

export async function approveAppointmentRecord(id: string) {
  const updated = await runWithCapacityLock(async (tx) => {
    const existing = await tx.appointment.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        date: true,
        timeSlot: true,
        status: true,
        leadFullName: true,
        leadEmail: true,
        customer: { select: { fullName: true, email: true, userId: true } },
        field: { select: { name: true } },
      },
    });
    if (!existing) {
      throw new AppError("NOT_FOUND", "Randevu bulunamadı.");
    }
    if (existing.status !== "PENDING") {
      throw new AppError(
        "CONFLICT",
        "Yalnızca onay bekleyen randevular onaylanabilir.",
      );
    }

    await assertDateAndCapacityInTx(tx, {
      dateStr: toDateOnlyString(existing.date),
      timeSlot: existing.timeSlot,
      excludeAppointmentId: existing.id,
    });

    await tx.appointment.update({
      where: { id: existing.id },
      data: { status: "APPROVED" },
    });

    return existing;
  });

  await notifyAppointmentStatus({
    to: updated.customer?.email ?? updated.leadEmail ?? null,
    customerName: updated.customer?.fullName ?? updated.leadFullName ?? "Müşteri",
    customerUserId: updated.customer?.userId ?? null,
    appointmentId: updated.id,
    status: "APPROVED",
    dateStr: toDateOnlyString(updated.date),
    timeSlot: updated.timeSlot,
    fieldName: updated.field?.name ?? null,
  });

  return updated;
}

export async function rescheduleAppointmentRecord(params: {
  id: string;
  dateStr: string;
  timeSlot: AppointmentTimeSlotKey;
  preferredNote?: string | null;
  actorRole: "ADMIN" | "OPERATOR" | "CUSTOMER";
  actorCustomerId?: string;
}) {
  const profile = await getOrCreateBusinessProfile();

  const updated = await runWithCapacityLock(async (tx) => {
    const existing = await tx.appointment.findFirst({
      where: { id: params.id, deletedAt: null },
      select: {
        id: true,
        customerId: true,
        date: true,
        timeSlot: true,
        status: true,
        leadFullName: true,
        leadEmail: true,
        customer: { select: { fullName: true, email: true, userId: true } },
        field: { select: { name: true } },
      },
    });
    if (!existing) {
      throw new AppError("NOT_FOUND", "Randevu bulunamadı.");
    }

    if (params.actorRole === "CUSTOMER") {
      if (!params.actorCustomerId || existing.customerId !== params.actorCustomerId) {
        throw new AppError(
          "FORBIDDEN",
          "Bu randevuyu değiştirme yetkiniz bulunmuyor.",
        );
      }
      if (
        !canCustomerModifyAppointment({
          date: existing.date,
          timeSlot: existing.timeSlot,
          cutoffHours: profile.cancelCutoffHours,
        })
      ) {
        throw new AppError(
          "CONFLICT",
          `Randevudan en az ${profile.cancelCutoffHours} saat öncesine kadar erteleme yapabilirsiniz. Lütfen işletme ile iletişime geçin.`,
        );
      }
    }

    if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
      throw new AppError(
        "CONFLICT",
        "Tamamlanan veya iptal edilen randevular ertelenemez.",
      );
    }

    const newDate = await assertDateAndCapacityInTx(tx, {
      dateStr: params.dateStr,
      timeSlot: params.timeSlot,
      excludeAppointmentId: existing.id,
    });

    const nextStatus =
      params.actorRole === "CUSTOMER" ? "PENDING" : existing.status;

    await tx.appointment.update({
      where: { id: existing.id },
      data: {
        date: newDate,
        timeSlot: params.timeSlot,
        status: nextStatus,
        ...(params.preferredNote !== undefined
          ? { preferredNote: params.preferredNote }
          : {}),
      },
    });

    return { existing, nextStatus };
  });

  await notifyAppointmentStatus({
    to: updated.existing.customer?.email ?? updated.existing.leadEmail ?? null,
    customerName:
      updated.existing.customer?.fullName ??
      updated.existing.leadFullName ??
      "Müşteri",
    customerUserId: updated.existing.customer?.userId ?? null,
    appointmentId: updated.existing.id,
    status: updated.nextStatus,
    dateStr: params.dateStr,
    timeSlot: params.timeSlot,
    fieldName: updated.existing.field?.name ?? null,
    note: "Randevu tarihi güncellendi.",
  });

  return updated.existing;
}

export async function cancelAppointmentRecord(params: {
  id: string;
  cancelReason: string;
  actorRole: "ADMIN" | "OPERATOR" | "CUSTOMER";
  actorCustomerId?: string;
}) {
  const profile = await getOrCreateBusinessProfile();

  const existing = await db.appointment.findFirst({
    where: { id: params.id, deletedAt: null },
    select: {
      id: true,
      customerId: true,
      date: true,
      timeSlot: true,
      status: true,
      leadFullName: true,
      leadEmail: true,
      customer: { select: { fullName: true, email: true, userId: true } },
      field: { select: { name: true } },
    },
  });

  if (!existing) {
    throw new AppError("NOT_FOUND", "Randevu bulunamadı.");
  }

  if (params.actorRole === "CUSTOMER") {
    if (!params.actorCustomerId || existing.customerId !== params.actorCustomerId) {
      throw new AppError(
        "FORBIDDEN",
        "Bu randevuyu iptal etme yetkiniz bulunmuyor.",
      );
    }
    if (
      !canCustomerModifyAppointment({
        date: existing.date,
        timeSlot: existing.timeSlot,
        cutoffHours: profile.cancelCutoffHours,
      })
    ) {
      throw new AppError(
        "CONFLICT",
        `Randevudan en az ${profile.cancelCutoffHours} saat öncesine kadar iptal edebilirsiniz. Lütfen işletme ile iletişime geçin.`,
      );
    }
  }

  if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
    throw new AppError(
      "CONFLICT",
      "Bu randevu zaten tamamlanmış veya iptal edilmiş.",
    );
  }

  await db.appointment.update({
    where: { id: existing.id },
    data: {
      status: "CANCELLED",
      cancelReason: params.cancelReason,
    },
  });

  await notifyAppointmentStatus({
    to: existing.customer?.email ?? existing.leadEmail ?? null,
    customerName:
      existing.customer?.fullName ?? existing.leadFullName ?? "Müşteri",
    customerUserId: existing.customer?.userId ?? null,
    appointmentId: existing.id,
    status: "CANCELLED",
    dateStr: toDateOnlyString(existing.date),
    timeSlot: existing.timeSlot,
    fieldName: existing.field?.name ?? null,
    note: `İptal nedeni: ${params.cancelReason}`,
  });

  return existing;
}
