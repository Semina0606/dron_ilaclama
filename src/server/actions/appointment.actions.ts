"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import {
  approveAppointmentSchema,
  cancelAppointmentSchema,
  convertLeadToCustomerSchema,
  createAdminAppointmentSchema,
  createBlockedDateSchema,
  deleteBlockedDateSchema,
  rescheduleAppointmentSchema,
  updateAppointmentSettingsSchema,
} from "@/lib/validators/appointment";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  approveAppointmentRecord,
  cancelAppointmentRecord,
  createAppointmentRecord,
  rescheduleAppointmentRecord,
} from "@/server/services/appointment.service";
import {
  convertLeadAppointmentToCustomer,
  createBlockedDateRecord,
  deleteBlockedDateRecord,
} from "@/server/services/appointment-query.service";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";

const createAdminAppointmentHandler = safeAction({
  schema: createAdminAppointmentSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const created = await createAppointmentRecord({
      customerId: input.customerId,
      fieldId: input.fieldId,
      dateStr: input.date,
      timeSlot: input.timeSlot,
      estimatedDecare: input.estimatedDecare,
      serviceType: input.serviceType,
      status: input.autoApprove ? "APPROVED" : "PENDING",
      source: "ADMIN",
      preferredNote: input.preferredNote,
    });
    setAudit({
      action: "APPOINTMENT_CREATED",
      entity: "Appointment",
      entityId: created.id,
      newData: {
        date: input.date,
        timeSlot: input.timeSlot,
        status: created.status,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");
    return { id: created.id };
  },
});

export async function createAdminAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createAdminAppointmentHandler(rawInput);
}

const approveAppointmentHandler = safeAction({
  schema: approveAppointmentSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const prev = await approveAppointmentRecord(input.id);
    setAudit({
      action: "APPOINTMENT_APPROVED",
      entity: "Appointment",
      entityId: prev.id,
      oldData: { status: prev.status },
      newData: { status: "APPROVED" },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");
    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    return { id: prev.id };
  },
});

export async function approveAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return approveAppointmentHandler(rawInput);
}

const rescheduleAdminAppointmentHandler = safeAction({
  schema: rescheduleAppointmentSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const prev = await rescheduleAppointmentRecord({
      id: input.id,
      dateStr: input.date,
      timeSlot: input.timeSlot,
      preferredNote: input.preferredNote,
      actorRole: user.role,
    });
    setAudit({
      action: "APPOINTMENT_RESCHEDULED",
      entity: "Appointment",
      entityId: prev.id,
      oldData: {
        date: toDateOnlyString(prev.date),
        timeSlot: prev.timeSlot,
      },
      newData: { date: input.date, timeSlot: input.timeSlot },
    });
    revalidatePath("/dashboard/appointments");
    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    return { id: prev.id };
  },
});

export async function rescheduleAdminAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return rescheduleAdminAppointmentHandler(rawInput);
}

const cancelAdminAppointmentHandler = safeAction({
  schema: cancelAppointmentSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const prev = await cancelAppointmentRecord({
      id: input.id,
      cancelReason: input.cancelReason,
      actorRole: user.role,
    });
    setAudit({
      action: "APPOINTMENT_CANCELLED",
      entity: "Appointment",
      entityId: prev.id,
      oldData: { status: prev.status },
      newData: { status: "CANCELLED", cancelReason: input.cancelReason },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");
    revalidatePath("/portal");
    revalidatePath("/portal/randevular");
    return { id: prev.id };
  },
});

export async function cancelAdminAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return cancelAdminAppointmentHandler(rawInput);
}

const convertLeadHandler = safeAction({
  schema: convertLeadToCustomerSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const result = await convertLeadAppointmentToCustomer({
      appointmentId: input.appointmentId,
      regionOverride: input.region,
    });
    setAudit({
      action: "APPOINTMENT_LEAD_CONVERTED",
      entity: "Appointment",
      entityId: input.appointmentId,
      newData: result,
    });
    revalidatePath("/dashboard/appointments");
    revalidatePath("/dashboard/customers");
    return result;
  },
});

export async function convertLeadToCustomerAction(
  rawInput: unknown,
): Promise<ActionResult<{ customerId: string; createdNewCustomer: boolean }>> {
  return convertLeadHandler(rawInput);
}

const createBlockedDateHandler = safeAction({
  schema: createBlockedDateSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const created = await createBlockedDateRecord({
      dateStr: input.date,
      reason: input.reason,
      createdById: user.id,
    });
    setAudit({
      action: "BLOCKED_DATE_CREATED",
      entity: "BlockedDate",
      entityId: created.id,
      newData: { date: created.date, reason: created.reason },
    });
    revalidatePath("/dashboard/appointments");
    revalidatePath("/dashboard/settings");
    return created;
  },
});

export async function createBlockedDateAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; date: string; reason: string }>> {
  return createBlockedDateHandler(rawInput);
}

const deleteBlockedDateHandler = safeAction({
  schema: deleteBlockedDateSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const removed = await deleteBlockedDateRecord(input.id);
    setAudit({
      action: "BLOCKED_DATE_DELETED",
      entity: "BlockedDate",
      entityId: removed.id,
      oldData: { date: toDateOnlyString(removed.date), reason: removed.reason },
    });
    revalidatePath("/dashboard/appointments");
    revalidatePath("/dashboard/settings");
    return { id: removed.id };
  },
});

export async function deleteBlockedDateAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteBlockedDateHandler(rawInput);
}

const updateAppointmentSettingsHandler = safeAction({
  schema: updateAppointmentSettingsSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const previous = await getOrCreateBusinessProfile();
    const updated = await db.businessProfile.update({
      where: { id: previous.id },
      data: {
        dailyCapacity: input.dailyCapacity,
        slotCapacity: input.slotCapacity,
        cancelCutoffHours: input.cancelCutoffHours,
        closedDays: Array.from(new Set(input.closedDays)).sort((a, b) => a - b),
      },
      select: {
        id: true,
        dailyCapacity: true,
        slotCapacity: true,
        cancelCutoffHours: true,
        closedDays: true,
      },
    });
    setAudit({
      action: "APPOINTMENT_SETTINGS_UPDATED",
      entity: "BusinessProfile",
      entityId: updated.id,
      oldData: {
        dailyCapacity: previous.dailyCapacity,
        slotCapacity: previous.slotCapacity,
        cancelCutoffHours: previous.cancelCutoffHours,
        closedDays: previous.closedDays,
      },
      newData: {
        dailyCapacity: updated.dailyCapacity,
        slotCapacity: updated.slotCapacity,
        cancelCutoffHours: updated.cancelCutoffHours,
        closedDays: updated.closedDays,
      },
    });
    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard/appointments");
    return updated;
  },
});

export async function updateAppointmentSettingsAction(rawInput: unknown): Promise<
  ActionResult<{
    id: string;
    dailyCapacity: number;
    slotCapacity: number;
    cancelCutoffHours: number;
    closedDays: number[];
  }>
> {
  return updateAppointmentSettingsHandler(rawInput);
}
