"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import {
  cancelAppointmentSchema,
  createPortalAppointmentSchema,
  rescheduleAppointmentSchema,
} from "@/lib/validators/appointment";
import { createFieldSchema } from "@/lib/validators/customer";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { getEffectiveOrganizationId, requireCustomerId } from "@/server/dal/guards";
import {
  cancelAppointmentRecord,
  createAppointmentRecord,
  rescheduleAppointmentRecord,
} from "@/server/services/appointment.service";

const createPortalFieldSchema = createFieldSchema.omit({ customerId: true });

const createPortalFieldHandler = safeAction({
  schema: createPortalFieldSchema,
  roles: ["CUSTOMER"],
  handler: async ({ input, user, setAudit }) => {
    const { customerId } = await requireCustomerId();
    const organizationId = getEffectiveOrganizationId(user);

    const created = await db.field.create({
      data: {
        organizationId,
        customerId,
        name: input.name,
        areaDecare: new Prisma.Decimal(input.areaDecare),
        cropType: input.cropType,
        locationText: input.locationText,
        lat: input.lat ? new Prisma.Decimal(input.lat) : null,
        lng: input.lng ? new Prisma.Decimal(input.lng) : null,
        sensitiveNeighborNote: input.sensitiveNeighborNote,
      },
      select: { id: true, name: true, areaDecare: true, cropType: true },
    });

    setAudit({
      action: "PORTAL_FIELD_CREATED",
      entity: "Field",
      entityId: created.id,
      newData: { customerId, name: created.name, cropType: created.cropType },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    revalidatePath(`/dashboard/customers/${customerId}`);

    return {
      id: created.id,
      name: created.name,
      areaDecare: created.areaDecare.toString(),
      cropType: created.cropType,
    };
  },
});

export async function createPortalFieldAction(
  rawInput: unknown,
): Promise<
  ActionResult<{ id: string; name: string; areaDecare: string; cropType: string }>
> {
  return createPortalFieldHandler(rawInput);
}

const createPortalAppointmentHandler = safeAction({
  schema: createPortalAppointmentSchema,
  roles: ["CUSTOMER"],
  handler: async ({ input, user, setAudit }) => {
    const { customerId } = await requireCustomerId();
    const field = await db.field.findFirst({
      where: { id: input.fieldId, customerId, deletedAt: null },
      select: { id: true, areaDecare: true },
    });
    if (!field) {
      throw new AppError(
        "FORBIDDEN",
        "Seçilen tarla hesabınıza ait değil veya bulunamadı.",
      );
    }

    const targetOrganizationId =
      input.organizationId?.trim() || getEffectiveOrganizationId(user);
    const targetOrg = await db.organization.findFirst({
      where: { id: targetOrganizationId, isActive: true },
      select: { id: true },
    });
    if (!targetOrg) {
      throw new AppError(
        "NOT_FOUND",
        "Seçilen yönetici / işletme bulunamadı veya aktif değil.",
      );
    }

    const created = await createAppointmentRecord({
      organizationId: targetOrg.id,
      customerId,
      fieldId: field.id,
      dateStr: input.date,
      timeSlot: input.timeSlot,
      estimatedDecare: input.estimatedDecare ?? field.areaDecare.toString(),
      serviceType: input.serviceType,
      status: "PENDING",
      source: "PORTAL",
      preferredNote: input.preferredNote,
    });

    setAudit({
      action: "PORTAL_APPOINTMENT_REQUESTED",
      entity: "Appointment",
      entityId: created.id,
      newData: {
        customerId,
        fieldId: field.id,
        date: input.date,
        timeSlot: input.timeSlot,
      },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");

    return { id: created.id };
  },
});

export async function createPortalAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createPortalAppointmentHandler(rawInput);
}

const reschedulePortalAppointmentHandler = safeAction({
  schema: rescheduleAppointmentSchema,
  roles: ["CUSTOMER"],
  handler: async ({ input, setAudit }) => {
    const { customerId } = await requireCustomerId();
    const prev = await rescheduleAppointmentRecord({
      id: input.id,
      dateStr: input.date,
      timeSlot: input.timeSlot,
      preferredNote: input.preferredNote,
      actorRole: "CUSTOMER",
      actorCustomerId: customerId,
    });

    setAudit({
      action: "PORTAL_APPOINTMENT_RESCHEDULED",
      entity: "Appointment",
      entityId: prev.id,
      oldData: {
        date: toDateOnlyString(prev.date),
        timeSlot: prev.timeSlot,
      },
      newData: { date: input.date, timeSlot: input.timeSlot },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    revalidatePath("/dashboard/appointments");
    return { id: prev.id };
  },
});

export async function reschedulePortalAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return reschedulePortalAppointmentHandler(rawInput);
}

const cancelPortalAppointmentHandler = safeAction({
  schema: cancelAppointmentSchema,
  roles: ["CUSTOMER"],
  handler: async ({ input, setAudit }) => {
    const { customerId } = await requireCustomerId();
    const prev = await cancelAppointmentRecord({
      id: input.id,
      cancelReason: input.cancelReason,
      actorRole: "CUSTOMER",
      actorCustomerId: customerId,
    });

    setAudit({
      action: "PORTAL_APPOINTMENT_CANCELLED",
      entity: "Appointment",
      entityId: prev.id,
      oldData: { status: prev.status },
      newData: { status: "CANCELLED", cancelReason: input.cancelReason },
    });

    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");
    return { id: prev.id };
  },
});

export async function cancelPortalAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return cancelPortalAppointmentHandler(rawInput);
}
