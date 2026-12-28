"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import {
  DASHBOARD_CACHE_TAG,
  FINANCE_CACHE_TAG,
} from "@/lib/finance-constants";
import {
  cancelOperationSchema,
  completeOperationSchema,
  createOperationSchema,
  operatorUpdateOperationSchema,
  startOperationSchema,
  updateOperationAdminSchema,
  updateOperationTotalSchema,
} from "@/lib/validators/operation";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  AuthError,
  getEffectiveOrganizationId,
  requireRole,
} from "@/server/dal/guards";
import { listOperationPhotos } from "@/server/services/operation-query.service";
import {
  cancelOperationRecord,
  completeOperationRecord,
  createOperationRecord,
  operatorUpdateOperationRecord,
  startOperationRecord,
  updateOperationAdminRecord,
  uploadOperationPhotoRecord,
  type OperationPhotoDTO,
} from "@/server/services/operation.service";
import { updateOperationTotalRecord } from "@/server/services/operation-total.service";

const createOperationHandler = safeAction({
  schema: createOperationSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    const { created } = await createOperationRecord(
      input,
      getEffectiveOrganizationId(user),
    );

    setAudit({
      action: "OPERATION_CREATED",
      entity: "SprayingOperation",
      entityId: created.id,
      newData: {
        customerId: created.customerId,
        fieldId: created.fieldId,
        operatorId: created.operatorId,
        operationDate: created.operationDate,
        pricingModel: created.pricingModel,
        sprayedDecare: created.sprayedDecare,
        durationHours: created.durationHours,
        totalAmount: created.pricing?.totalAmount ?? null,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/operations");
    revalidatePath("/dashboard/reports");
    revalidatePath("/dashboard/appointments");
    revalidatePath("/dashboard/inventory");
    revalidatePath(`/dashboard/customers/${created.customerId}`);

    return { id: created.id };
  },
});

export async function createOperationAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createOperationHandler(rawInput);
}

const updateOperationAdminHandler = safeAction({
  schema: updateOperationAdminSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const { previous, updated } = await updateOperationAdminRecord(input);

    setAudit({
      action: "OPERATION_UPDATED",
      entity: "SprayingOperation",
      entityId: updated.id,
      oldData: {
        operatorId: previous.operatorId,
        pricingModel: previous.pricingModel,
        sprayedDecare: previous.sprayedDecare,
        durationHours: previous.durationHours,
        extraFee: previous.pricing?.extraFee,
        discount: previous.pricing?.discount,
        totalAmount: previous.pricing?.totalAmount,
      },
      newData: {
        operatorId: updated.operatorId,
        pricingModel: updated.pricingModel,
        sprayedDecare: updated.sprayedDecare,
        durationHours: updated.durationHours,
        extraFee: updated.pricing?.extraFee,
        discount: updated.pricing?.discount,
        totalAmount: updated.pricing?.totalAmount,
      },
    });

    revalidatePath("/dashboard/operations");
    revalidatePath("/dashboard/reports");
    revalidatePath(`/dashboard/customers/${updated.customerId}`);

    return { id: updated.id };
  },
});

export async function updateOperationAdminAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateOperationAdminHandler(rawInput);
}

const updateOperationTotalHandler = safeAction({
  schema: updateOperationTotalSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const result = await updateOperationTotalRecord(input);

    setAudit({
      action: "OPERATION_TOTAL_UPDATED",
      entity: "SprayingOperation",
      entityId: result.id,
      oldData: {
        subtotal: result.oldSubtotal,
        vatAmount: result.oldVatAmount,
        totalAmount: result.oldTotalAmount,
      },
      newData: {
        subtotal: result.newSubtotal,
        vatAmount: result.newVatAmount,
        totalAmount: result.newTotalAmount,
        reason: input.reason || null,
      },
    });

    revalidateTag(FINANCE_CACHE_TAG, "max");
    revalidateTag(DASHBOARD_CACHE_TAG, "max");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/operations");
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/payments");
    revalidatePath("/dashboard/reports");
    revalidatePath(`/dashboard/customers/${result.customerId}`);

    return { id: result.id, totalAmount: result.newTotalAmount };
  },
});

export async function updateOperationTotalAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; totalAmount: string }>> {
  return updateOperationTotalHandler(rawInput);
}

const operatorUpdateOperationHandler = safeAction({
  schema: operatorUpdateOperationSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const { previous, updated } = await operatorUpdateOperationRecord(
      input,
      user,
    );

    setAudit({
      action: "OPERATION_FIELD_UPDATED",
      entity: "SprayingOperation",
      entityId: updated.id,
      oldData: {
        durationHours: previous.durationHours,
        travelHours: previous.travelHours,
        sprayedDecare: previous.sprayedDecare,
      },
      newData: {
        durationHours: updated.durationHours,
        travelHours: updated.travelHours,
        sprayedDecare: updated.sprayedDecare,
      },
    });

    revalidatePath("/dashboard/operations");
    return { id: updated.id };
  },
});

export async function operatorUpdateOperationAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return operatorUpdateOperationHandler(rawInput);
}

const startOperationHandler = safeAction({
  schema: startOperationSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const result = await startOperationRecord(input.id, user);

    setAudit({
      action: "OPERATION_STARTED",
      entity: "SprayingOperation",
      entityId: result.id,
      oldData: { status: result.previousStatus },
      newData: { status: "IN_PROGRESS" },
    });

    revalidatePath("/dashboard/operations");
    return { id: result.id };
  },
});

export async function startOperationAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return startOperationHandler(rawInput);
}

const completeOperationHandler = safeAction({
  schema: completeOperationSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const result = await completeOperationRecord(input.id, user);

    setAudit({
      action: "OPERATION_COMPLETED",
      entity: "SprayingOperation",
      entityId: result.id,
      oldData: { status: result.previousStatus },
      newData: { status: "COMPLETED", receivableId: result.receivableId },
    });

    revalidateTag(FINANCE_CACHE_TAG, "max");
    revalidateTag(DASHBOARD_CACHE_TAG, "max");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/operations");
    revalidatePath("/dashboard/reports");
    revalidatePath("/dashboard/appointments");
    revalidatePath("/dashboard/inventory");
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/payments");
    revalidatePath(`/dashboard/customers/${result.customerId}`);
    return { id: result.id };
  },
});

export async function completeOperationAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return completeOperationHandler(rawInput);
}

const cancelOperationHandler = safeAction({
  schema: cancelOperationSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const result = await cancelOperationRecord(input.id, input.cancelReason);

    setAudit({
      action: "OPERATION_CANCELLED",
      entity: "SprayingOperation",
      entityId: result.id,
      oldData: { status: result.previousStatus },
      newData: { status: "CANCELLED", cancelReason: input.cancelReason },
    });

    revalidateTag(FINANCE_CACHE_TAG, "max");
    revalidateTag(DASHBOARD_CACHE_TAG, "max");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/operations");
    revalidatePath("/dashboard/inventory");
    revalidatePath("/dashboard/finance");
    revalidatePath("/dashboard/payments");
    revalidatePath(`/dashboard/customers/${result.customerId}`);
    return { id: result.id };
  },
});

export async function cancelOperationAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return cancelOperationHandler(rawInput);
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

const uploadPhotoSchema = z.object({
  operationId: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
  tag: z.enum(["BEFORE", "AFTER"]).optional().nullable(),
  bytes: z
    .instanceof(Buffer)
    .refine((buf) => buf.byteLength > 0, "Fotoğraf dosyası boş olamaz.")
    .refine(
      (buf) => buf.byteLength <= MAX_PHOTO_BYTES,
      "Fotoğraf dosyası en fazla 5 MB olabilir.",
    ),
});

const uploadOperationPhotoHandler = safeAction({
  schema: uploadPhotoSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const photo = await uploadOperationPhotoRecord({
      operationId: input.operationId,
      buffer: input.bytes,
      tag: input.tag ?? null,
      actor: user,
    });

    setAudit({
      action: "OPERATION_PHOTO_UPLOADED",
      entity: "SprayingOperation",
      entityId: input.operationId,
      newData: { fileAssetId: photo.id, mime: photo.mime, tag: photo.tag },
    });

    revalidatePath("/dashboard/operations");
    revalidatePath("/portal");
    return photo;
  },
});

export async function uploadOperationPhotoAction(
  formData: FormData,
): Promise<ActionResult<OperationPhotoDTO>> {
  try {
    await requireRole(["ADMIN", "OPERATOR"]);
  } catch (err) {
    if (err instanceof AuthError) {
      return { ok: false, error: { code: err.code, message: err.message } };
    }
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Oturum açmanız gerekiyor." },
    };
  }
  const operationId = formData.get("operationId");
  const file = formData.get("photo");
  const rawTag = formData.get("tag");
  const tag =
    rawTag === "BEFORE" || rawTag === "AFTER" ? rawTag : null;
  if (typeof operationId !== "string" || !operationId.trim()) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "Operasyon kimliği eksik." },
    };
  }
  if (!(file instanceof File)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Lütfen yüklemek için bir fotoğraf seçin.",
      },
    };
  }
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Fotoğraf boş olamaz ve en fazla 5 MB olabilir.",
      },
    };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  return uploadOperationPhotoHandler({ operationId, tag, bytes });
}

const getPhotosSchema = z.object({
  operationId: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
});

const getOperationPhotosHandler = safeAction({
  schema: getPhotosSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    return listOperationPhotos(input.operationId, user);
  },
});

export async function getOperationPhotosAction(
  rawInput: unknown,
): Promise<ActionResult<OperationPhotoDTO[]>> {
  return getOperationPhotosHandler(rawInput);
}
