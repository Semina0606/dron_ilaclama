"use server";

import { revalidatePath } from "next/cache";
import {
  createFollowUpSchema,
  saveDayPlanSchema,
  sendFollowUpMessageSchema,
  updateFollowUpStatusSchema,
  updateSeasonSettingsSchema,
} from "@/lib/validators/season-plan";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { saveDayPlanRecord } from "@/server/services/day-plan.service";
import {
  createFollowUpRecord,
  sendApprovedFollowUpMessage,
  updateFollowUpStatusRecord,
  updateSeasonSettingsRecord,
  type SeasonSettingsDTO,
} from "@/server/services/season-followup.service";

const updateSeasonSettingsHandler = safeAction({
  schema: updateSeasonSettingsSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const { previous, updated } = await updateSeasonSettingsRecord(input);
    setAudit({
      action: "SEASON_SETTINGS_UPDATED",
      entity: "BusinessProfile",
      entityId: "default",
      oldData: {
        seasonStartDate: previous.seasonStartDate,
        seasonEndDate: previous.seasonEndDate,
        dailyMaxHours: previous.dailyMaxHours,
        templateCount: previous.followUpCropTemplates.length,
      },
      newData: {
        seasonStartDate: updated.seasonStartDate,
        seasonEndDate: updated.seasonEndDate,
        dailyMaxHours: updated.dailyMaxHours,
        templateCount: updated.followUpCropTemplates.length,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard/appointments/plan");
    revalidatePath("/dashboard/reports");
    return updated;
  },
});

export async function updateSeasonSettingsAction(
  rawInput: unknown,
): Promise<ActionResult<SeasonSettingsDTO>> {
  return updateSeasonSettingsHandler(rawInput);
}

const createFollowUpHandler = safeAction({
  schema: createFollowUpSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const created = await createFollowUpRecord(input, user);
    setAudit({
      action: "FOLLOW_UP_CREATED",
      entity: "FollowUp",
      entityId: created.id,
      newData: {
        fieldId: input.fieldId,
        dueDate: input.dueDate,
        reason: input.reason,
      },
    });
    revalidatePath("/dashboard/appointments/plan");
    revalidatePath(`/dashboard/customers/${created.customerId}`);
    return { id: created.id };
  },
});

export async function createFollowUpAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createFollowUpHandler(rawInput);
}

const updateFollowUpStatusHandler = safeAction({
  schema: updateFollowUpStatusSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await updateFollowUpStatusRecord(input.id, input.status);
    setAudit({
      action: "FOLLOW_UP_STATUS_UPDATED",
      entity: "FollowUp",
      entityId: res.id,
      oldData: { status: res.previousStatus },
      newData: { status: input.status },
    });
    revalidatePath("/dashboard/appointments/plan");
    return { id: res.id };
  },
});

export async function updateFollowUpStatusAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateFollowUpStatusHandler(rawInput);
}

const sendFollowUpMessageHandler = safeAction({
  schema: sendFollowUpMessageSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await sendApprovedFollowUpMessage(input);
    setAudit({
      action: "FOLLOW_UP_MESSAGE_SENT",
      entity: "FollowUp",
      entityId: res.id,
      newData: { channel: res.channel, status: res.status },
    });
    revalidatePath("/dashboard/appointments/plan");
    return res;
  },
});

export async function sendFollowUpMessageAction(rawInput: unknown): Promise<
  ActionResult<{
    id: string;
    channel: string;
    whatsappUrl: string | null;
    status: string;
  }>
> {
  return sendFollowUpMessageHandler(rawInput);
}

const saveDayPlanHandler = safeAction({
  schema: saveDayPlanSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await saveDayPlanRecord(input);
    setAudit({
      action: "DAY_PLAN_SAVED",
      entity: "DayPlan",
      entityId: res.planId,
      newData: {
        date: input.date,
        operatorId: input.operatorId,
        stopCount: res.stopCount,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments/plan");
    revalidatePath("/dashboard/operations");
    return res;
  },
});

export async function saveDayPlanAction(
  rawInput: unknown,
): Promise<ActionResult<{ planId: string; stopCount: number }>> {
  return saveDayPlanHandler(rawInput);
}
