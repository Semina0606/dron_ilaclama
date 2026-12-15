"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import {
  DASHBOARD_CACHE_TAG,
  FINANCE_CACHE_TAG,
} from "@/lib/finance-constants";
import { getIstanbulTodayString } from "@/lib/date";
import { addDaysDateOnly } from "@/lib/spray-log-math";
import {
  completeOperationWithLogSchema,
  createSprayLogSchema,
  deleteSprayLogSchema,
  submitCustomerFeedbackSchema,
} from "@/lib/validators/spray-log";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  submitCustomerFeedbackRecord,
  type CustomerFeedbackDTO,
} from "@/server/services/feedback.service";
import { completeOperationRecord } from "@/server/services/operation.service";
import {
  createSprayLogRecord,
  deleteSprayLogRecord,
  listSprayLogsForOperation,
  type SprayLogDTO,
} from "@/server/services/spray-log.service";

const createSprayLogHandler = safeAction({
  schema: createSprayLogSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const { created, customerId } = await createSprayLogRecord(input, user);

    setAudit({
      action: "SPRAY_LOG_CREATED",
      entity: "SprayLog",
      entityId: created.id,
      newData: {
        operationId: created.operationId,
        productName: created.productName,
        dosePerDecare: created.dosePerDecare,
        waterPerDecare: created.waterPerDecare,
        preHarvestDays: created.preHarvestDays,
      },
    });

    revalidatePath("/dashboard/operations");
    revalidatePath(`/dashboard/customers/${customerId}`);
    revalidatePath("/portal");
    return created;
  },
});

export async function createSprayLogAction(
  rawInput: unknown,
): Promise<ActionResult<SprayLogDTO>> {
  return createSprayLogHandler(rawInput);
}

const deleteSprayLogHandler = safeAction({
  schema: deleteSprayLogSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const res = await deleteSprayLogRecord(input.id, input.operationId, user);

    setAudit({
      action: "SPRAY_LOG_DELETED",
      entity: "SprayLog",
      entityId: res.id,
      oldData: { operationId: input.operationId },
    });

    revalidatePath("/dashboard/operations");
    revalidatePath(`/dashboard/customers/${res.customerId}`);
    revalidatePath("/portal");
    return { id: res.id };
  },
});

export async function deleteSprayLogAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteSprayLogHandler(rawInput);
}

const listSprayLogsHandler = safeAction({
  schema: z.object({ operationId: z.string().trim().min(1) }),
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    return listSprayLogsForOperation(input.operationId, user);
  },
});

export async function getOperationSprayLogsAction(
  rawInput: unknown,
): Promise<ActionResult<SprayLogDTO[]>> {
  return listSprayLogsHandler(rawInput);
}

const completeWithLogHandler = safeAction({
  schema: completeOperationWithLogSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");

    const followUp =
      input.followUpDays && input.followUpDays > 0
        ? {
            dueDate: addDaysDateOnly(getIstanbulTodayString(), input.followUpDays),
            reason:
              input.followUpReason ||
              `Tekrar ilaçlama takibi (${input.followUpDays} gün sonra)`,
          }
        : null;

    const result = await completeOperationRecord(input.id, user, {
      sprayLog: input.sprayLog ?? null,
      followUp,
    });

    setAudit({
      action: "OPERATION_COMPLETED",
      entity: "SprayingOperation",
      entityId: result.id,
      oldData: { status: result.previousStatus },
      newData: {
        status: "COMPLETED",
        receivableId: result.receivableId,
        sprayLogId: result.sprayLogId,
        followUpId: result.followUpId,
      },
    });

    revalidateTag(FINANCE_CACHE_TAG, "max");
    revalidateTag(DASHBOARD_CACHE_TAG, "max");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/operations");
    revalidatePath("/dashboard/appointments");
    revalidatePath("/dashboard/appointments/plan");
    revalidatePath("/dashboard/inventory");
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/payments");
    revalidatePath(`/dashboard/customers/${result.customerId}`);
    revalidatePath("/portal");

    return {
      id: result.id,
      sprayLogId: result.sprayLogId,
      followUpId: result.followUpId,
    };
  },
});

export async function completeOperationWithLogAction(
  rawInput: unknown,
): Promise<
  ActionResult<{
    id: string;
    sprayLogId: string | null;
    followUpId: string | null;
  }>
> {
  return completeWithLogHandler(rawInput);
}

const submitFeedbackHandler = safeAction({
  schema: submitCustomerFeedbackSchema,
  roles: ["CUSTOMER"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const feedback = await submitCustomerFeedbackRecord(input, user);

    setAudit({
      action: "CUSTOMER_FEEDBACK_SUBMITTED",
      entity: "CustomerFeedback",
      entityId: feedback.id,
      newData: {
        operationId: feedback.operationId,
        rating: feedback.rating,
      },
    });

    revalidatePath("/portal");
    revalidatePath("/dashboard/operations");
    return feedback;
  },
});

export async function submitCustomerFeedbackAction(
  rawInput: unknown,
): Promise<ActionResult<CustomerFeedbackDTO>> {
  return submitFeedbackHandler(rawInput);
}
