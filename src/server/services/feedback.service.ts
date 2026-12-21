import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import type { SubmitCustomerFeedbackInput } from "@/lib/validators/spray-log";
import { AppError } from "@/server/action";
import { AuthError, type SessionUser } from "@/server/dal/guards";
import {
  OPERATION_PHOTO_OWNER_TYPE,
  type OperationPhotoTag,
} from "@/server/services/operation-types";

export interface CustomerFeedbackDTO {
  id: string;
  operationId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface PortalOperationPhotoItem {
  id: string;
  tag: OperationPhotoTag | null;
  mime: string;
  /** IDOR korumalı proxy/signed-url endpoint */
  href: string;
  createdAt: string;
}

export interface PortalCompletedOperationDTO {
  id: string;
  operationDate: string;
  fieldId: string;
  fieldName: string;
  cropType: string;
  sprayedDecare: string;
  operatorName: string;
  sprayLogs: Array<{
    id: string;
    productName: string;
    dosePerDecare: string;
    waterPerDecare: string;
    preHarvestDays: number | null;
  }>;
  photos: PortalOperationPhotoItem[];
  feedback: CustomerFeedbackDTO | null;
}

export async function listPortalCompletedOperations(
  customerId: string,
): Promise<PortalCompletedOperationDTO[]> {
  const ops = await db.sprayingOperation.findMany({
    where: {
      customerId,
      status: "COMPLETED",
      deletedAt: null,
    },
    orderBy: [{ operationDate: "desc" }, { completedAt: "desc" }],
    take: 30,
    select: {
      id: true,
      operationDate: true,
      fieldId: true,
      sprayedDecare: true,
      field: { select: { name: true, cropType: true } },
      operator: { select: { name: true } },
      sprayLogs: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          productName: true,
          dosePerDecare: true,
          waterPerDecare: true,
          preHarvestDays: true,
        },
      },
      feedback: {
        select: {
          id: true,
          operationId: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      },
    },
  });

  if (ops.length === 0) return [];

  const photoRows = await db.fileAsset.findMany({
    where: {
      ownerType: OPERATION_PHOTO_OWNER_TYPE,
      ownerId: { in: ops.map((o) => o.id) },
      deletedAt: null,
    },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: {
      id: true,
      ownerId: true,
      mime: true,
      tag: true,
      createdAt: true,
    },
  });

  const photosByOp = new Map<string, PortalOperationPhotoItem[]>();
  for (const p of photoRows) {
    const list = photosByOp.get(p.ownerId) ?? [];
    list.push({
      id: p.id,
      tag: p.tag === "BEFORE" || p.tag === "AFTER" ? p.tag : null,
      mime: p.mime,
      href: `/api/files/operation-photo/${p.id}`,
      createdAt: p.createdAt.toISOString(),
    });
    photosByOp.set(p.ownerId, list);
  }

  return ops.map((op) => ({
    id: op.id,
    operationDate: toDateOnlyString(op.operationDate),
    fieldId: op.fieldId,
    fieldName: op.field.name,
    cropType: op.field.cropType,
    sprayedDecare: op.sprayedDecare.toFixed(2),
    operatorName: op.operator.name,
    sprayLogs: op.sprayLogs.map((l) => ({
      id: l.id,
      productName: l.productName,
      dosePerDecare: l.dosePerDecare.toString(),
      waterPerDecare: l.waterPerDecare.toString(),
      preHarvestDays: l.preHarvestDays,
    })),
    photos: photosByOp.get(op.id) ?? [],
    feedback: op.feedback
      ? {
          id: op.feedback.id,
          operationId: op.feedback.operationId,
          rating: op.feedback.rating,
          comment: op.feedback.comment,
          createdAt: op.feedback.createdAt.toISOString(),
        }
      : null,
  }));
}

export async function submitCustomerFeedbackRecord(
  input: SubmitCustomerFeedbackInput,
  actor: SessionUser,
): Promise<CustomerFeedbackDTO> {
  if (actor.role !== "CUSTOMER") {
    throw new AuthError(
      "FORBIDDEN",
      "Memnuniyet değerlendirmesi yalnızca müşteri hesabıyla gönderilebilir.",
    );
  }

  const customer = await db.customer.findFirst({
    where: { userId: actor.id, deletedAt: null },
    select: { id: true },
  });
  if (!customer) {
    throw new AuthError("FORBIDDEN", "Hesabınızla eşleşen müşteri kaydı bulunamadı.");
  }

  const op = await db.sprayingOperation.findFirst({
    where: { id: input.operationId, deletedAt: null },
    select: {
      id: true,
      customerId: true,
      status: true,
      feedback: { select: { id: true } },
    },
  });
  if (!op) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  if (op.customerId !== customer.id) {
    throw new AuthError(
      "FORBIDDEN",
      "Yalnızca kendi operasyonlarınız için değerlendirme yapabilirsiniz.",
    );
  }
  if (op.status !== "COMPLETED") {
    throw new AppError(
      "CONFLICT",
      "Değerlendirme yalnızca tamamlanmış operasyonlar için yapılabilir.",
    );
  }
  if (op.feedback) {
    throw new AppError(
      "CONFLICT",
      "Bu operasyon için değerlendirme zaten gönderilmiş.",
    );
  }

  const created = await db.customerFeedback.create({
    data: {
      operationId: op.id,
      customerId: customer.id,
      rating: input.rating,
      comment: input.comment,
    },
  });

  return {
    id: created.id,
    operationId: created.operationId,
    rating: created.rating,
    comment: created.comment,
    createdAt: created.createdAt.toISOString(),
  };
}
