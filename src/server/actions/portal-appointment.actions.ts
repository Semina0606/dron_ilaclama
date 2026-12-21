"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import {
  cancelAppointmentSchema,
  createPortalAppointmentSchema,
  rescheduleAppointmentSchema,
} from "@/lib/validators/appointment";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { requireCustomerId } from "@/server/dal/guards";
import {
  cancelAppointmentRecord,
  createAppointmentRecord,
  rescheduleAppointmentRecord,
} from "@/server/services/appointment.service";

const createPortalAppointmentHandler = safeAction({
  schema: createPortalAppointmentSchema,
  roles: ["CUSTOMER"],
  handler: async ({ input, setAudit }) => {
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

    const created = await createAppointmentRecord({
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
