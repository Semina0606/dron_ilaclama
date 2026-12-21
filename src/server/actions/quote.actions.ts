"use server";

import { revalidatePath } from "next/cache";
import {
  convertQuoteToOperationSchema,
  createQuoteSchema,
  updateQuoteStatusSchema,
} from "@/lib/validators/quote";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  convertQuoteToOperationRecord,
  createQuoteRecord,
  updateQuoteStatusRecord,
  type QuoteDTO,
} from "@/server/services/quote.service";

const createQuoteHandler = safeAction({
  schema: createQuoteSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const created = await createQuoteRecord(input, user.id);

    setAudit({
      action: "QUOTE_CREATED",
      entity: "Quote",
      entityId: created.id,
      newData: {
        customerId: created.customerId,
        pricingModel: created.pricingModel,
        totalAmount: created.totalAmount,
        validUntil: created.validUntil,
      },
    });

    revalidatePath("/dashboard/operations");
    return created;
  },
});

export async function createQuoteAction(
  rawInput: unknown,
): Promise<ActionResult<QuoteDTO>> {
  return createQuoteHandler(rawInput);
}

const updateQuoteStatusHandler = safeAction({
  schema: updateQuoteStatusSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const result = await updateQuoteStatusRecord(input.id, input.status);

    setAudit({
      action: "QUOTE_STATUS_UPDATED",
      entity: "Quote",
      entityId: result.id,
      oldData: { status: result.previousStatus },
      newData: { status: result.status },
    });

    revalidatePath("/dashboard/operations");
    return result;
  },
});

export async function updateQuoteStatusAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; status: string }>> {
  return updateQuoteStatusHandler(rawInput);
}

const convertQuoteToOperationHandler = safeAction({
  schema: convertQuoteToOperationSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const result = await convertQuoteToOperationRecord(input);

    setAudit({
      action: "QUOTE_CONVERTED_TO_OPERATION",
      entity: "Quote",
      entityId: input.quoteId,
      newData: {
        operationId: result.operationId,
        appointmentId: result.appointmentId,
        totalAmount: result.totalAmount,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/operations");
    revalidatePath("/dashboard/appointments");
    revalidatePath(`/dashboard/customers/${input.customerId}`);

    return result;
  },
});

export async function convertQuoteToOperationAction(
  rawInput: unknown,
): Promise<
  ActionResult<{
    operationId: string;
    appointmentId: string | null;
    totalAmount: string;
  }>
> {
  return convertQuoteToOperationHandler(rawInput);
}
