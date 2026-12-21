import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  getIstanbulTodayString,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import {
  computePreHarvestAlert,
  type PreHarvestAlertDTO,
} from "@/lib/spray-log-math";
import type { CreateSprayLogInput } from "@/lib/validators/spray-log";
import { AppError } from "@/server/action";
import { AuthError, type SessionUser } from "@/server/dal/guards";
import {
  assertOperationActorAccess,
  OPERATION_PHOTO_OWNER_TYPE,
} from "@/server/services/operation-types";
import {
  getSignedFileUrl,
  type StorageDriver,
} from "@/server/services/storage.service";

export interface SprayLogDTO {
  id: string;
  operationId: string;
  productName: string;
  registrationNo: string | null;
  dosePerDecare: string;
  waterPerDecare: string;
  targetPest: string | null;
  windKmh: string | null;
  tempC: string | null;
  preHarvestDays: number | null;
  notes: string | null;
  createdAt: string;
}

export interface FieldSprayTimelineItemDTO {
  id: string;
  operationId: string;
  operationDate: string;
  sprayedDecare: string;
  operatorName: string;
  productName: string;
  registrationNo: string | null;
  dosePerDecare: string;
  waterPerDecare: string;
  targetPest: string | null;
  windKmh: string | null;
  tempC: string | null;
  preHarvestDays: number | null;
  notes: string | null;
}

export interface FieldSprayHistoryDTO {
  fieldId: string;
  fieldName: string;
  cropType: string;
  areaDecare: string;
  customerId: string;
  customerName: string;
  preHarvestAlert: PreHarvestAlertDTO | null;
  items: FieldSprayTimelineItemDTO[];
}

function serializeSprayLog(row: {
  id: string;
  operationId: string;
  productName: string;
  registrationNo: string | null;
  dosePerDecare: Prisma.Decimal;
  waterPerDecare: Prisma.Decimal;
  targetPest: string | null;
  windKmh: Prisma.Decimal | null;
  tempC: Prisma.Decimal | null;
  preHarvestDays: number | null;
  notes: string | null;
  createdAt: Date;
}): SprayLogDTO {
  return {
    id: row.id,
    operationId: row.operationId,
    productName: row.productName,
    registrationNo: row.registrationNo,
    dosePerDecare: row.dosePerDecare.toString(),
    waterPerDecare: row.waterPerDecare.toString(),
    targetPest: row.targetPest,
    windKmh: row.windKmh ? row.windKmh.toFixed(1) : null,
    tempC: row.tempC ? row.tempC.toFixed(1) : null,
    preHarvestDays: row.preHarvestDays,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function assertOperationViewAccess(
  operation: { operatorId: string; customerId: string },
  actor: SessionUser,
): Promise<void> {
  if (actor.role === "ADMIN") return;
  if (actor.role === "OPERATOR" && operation.operatorId === actor.id) return;
  if (actor.role === "CUSTOMER") {
    const customer = await db.customer.findFirst({
      where: { userId: actor.id, deletedAt: null },
      select: { id: true },
    });
    if (customer && customer.id === operation.customerId) {
      return;
    }
  }
  throw new AuthError("FORBIDDEN", "Bu operasyon kaydına erişim yetkiniz yok.");
}

export async function listSprayLogsForOperation(
  operationId: string,
  actor: SessionUser,
): Promise<SprayLogDTO[]> {
  const op = await db.sprayingOperation.findFirst({
    where: { id: operationId, deletedAt: null },
    select: { id: true, operatorId: true, customerId: true },
  });
  if (!op) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  await assertOperationViewAccess(op, actor);

  const rows = await db.sprayLog.findMany({
    where: { operationId: op.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return rows.map(serializeSprayLog);
}

export async function createSprayLogRecord(
  input: CreateSprayLogInput,
  actor: SessionUser,
): Promise<{ created: SprayLogDTO; customerId: string }> {
  const op = await db.sprayingOperation.findFirst({
    where: { id: input.operationId, deletedAt: null },
    select: { id: true, operatorId: true, customerId: true, status: true },
  });
  if (!op) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  assertOperationActorAccess(op, actor);
  if (op.status === "CANCELLED") {
    throw new AppError(
      "CONFLICT",
      "İptal edilmiş operasyona ilaçlama kaydı eklenemez.",
    );
  }

  const row = await db.sprayLog.create({
    data: {
      operationId: op.id,
      productName: input.productName,
      registrationNo: input.registrationNo,
      dosePerDecare: new Prisma.Decimal(input.dosePerDecare),
      waterPerDecare: new Prisma.Decimal(input.waterPerDecare),
      targetPest: input.targetPest,
      windKmh: input.windKmh ? new Prisma.Decimal(input.windKmh) : null,
      tempC: input.tempC ? new Prisma.Decimal(input.tempC) : null,
      preHarvestDays: input.preHarvestDays,
      notes: input.notes,
      createdById: actor.id,
    },
  });

  return { created: serializeSprayLog(row), customerId: op.customerId };
}

export async function deleteSprayLogRecord(
  id: string,
  operationId: string,
  actor: SessionUser,
): Promise<{ id: string; customerId: string }> {
  const log = await db.sprayLog.findFirst({
    where: { id, operationId },
    include: {
      operation: {
        select: { id: true, operatorId: true, customerId: true, deletedAt: true },
      },
    },
  });
  if (!log || log.operation.deletedAt) {
    throw new AppError("NOT_FOUND", "İlaçlama kaydı bulunamadı.");
  }
  assertOperationActorAccess(log.operation, actor);

  await db.sprayLog.delete({ where: { id: log.id } });
  return { id: log.id, customerId: log.operation.customerId };
}

export async function getActivePreHarvestAlertsByFieldIds(
  fieldIds: string[],
  referenceDateStr: string = getIstanbulTodayString(),
): Promise<Map<string, PreHarvestAlertDTO>> {
  const uniqueIds = [...new Set(fieldIds.filter(Boolean))];
  if (uniqueIds.length === 0) return new Map();

  const rows = await db.sprayLog.findMany({
    where: {
      preHarvestDays: { gt: 0 },
      operation: {
        fieldId: { in: uniqueIds },
        deletedAt: null,
        status: { not: "CANCELLED" },
      },
    },
    orderBy: { operation: { operationDate: "desc" } },
    take: 500,
    select: {
      productName: true,
      preHarvestDays: true,
      operation: {
        select: { fieldId: true, operationDate: true },
      },
    },
  });

  const grouped = new Map<
    string,
    Array<{ operationDate: string; productName: string; preHarvestDays: number | null }>
  >();

  for (const r of rows) {
    const fId = r.operation.fieldId;
    const list = grouped.get(fId) ?? [];
    list.push({
      operationDate: toDateOnlyString(r.operation.operationDate),
      productName: r.productName,
      preHarvestDays: r.preHarvestDays,
    });
    grouped.set(fId, list);
  }

  const alerts = new Map<string, PreHarvestAlertDTO>();
  for (const [fieldId, candidates] of grouped.entries()) {
    const alert = computePreHarvestAlert(fieldId, candidates, referenceDateStr);
    if (alert) alerts.set(fieldId, alert);
  }
  return alerts;
}

export async function getFieldSprayHistory(
  fieldId: string,
  actor: SessionUser,
  filters?: { dateFrom?: string; dateTo?: string; referenceDateStr?: string },
): Promise<FieldSprayHistoryDTO> {
  const field = await db.field.findFirst({
    where: { id: fieldId, deletedAt: null },
    select: {
      id: true,
      name: true,
      cropType: true,
      areaDecare: true,
      customerId: true,
      customer: { select: { fullName: true } },
    },
  });
  if (!field) throw new AppError("NOT_FOUND", "Tarla kaydı bulunamadı.");

  if (actor.role === "CUSTOMER") {
    const cust = await db.customer.findFirst({
      where: { userId: actor.id, deletedAt: null },
      select: { id: true },
    });
    if (!cust || cust.id !== field.customerId) {
      throw new AuthError("FORBIDDEN", "Yalnızca kendi tarlalarınıza erişebilirsiniz.");
    }
  }

  const dateWhere: Prisma.DateTimeFilter = {};
  if (filters?.dateFrom) dateWhere.gte = parseDateOnly(filters.dateFrom);
  if (filters?.dateTo) dateWhere.lte = parseDateOnly(filters.dateTo);

  const rows = await db.sprayLog.findMany({
    where: {
      operation: {
        fieldId: field.id,
        deletedAt: null,
        status: { not: "CANCELLED" },
        ...(filters?.dateFrom || filters?.dateTo ? { operationDate: dateWhere } : {}),
      },
    },
    orderBy: [{ operation: { operationDate: "desc" } }, { createdAt: "desc" }],
    take: 250,
    include: {
      operation: {
        select: {
          id: true,
          operationDate: true,
          sprayedDecare: true,
          operator: { select: { name: true } },
        },
      },
    },
  });

  const refDate = filters?.referenceDateStr ?? getIstanbulTodayString();
  const items: FieldSprayTimelineItemDTO[] = rows.map((r) => ({
    id: r.id,
    operationId: r.operation.id,
    operationDate: toDateOnlyString(r.operation.operationDate),
    sprayedDecare: r.operation.sprayedDecare.toFixed(2),
    operatorName: r.operation.operator.name,
    productName: r.productName,
    registrationNo: r.registrationNo,
    dosePerDecare: r.dosePerDecare.toString(),
    waterPerDecare: r.waterPerDecare.toString(),
    targetPest: r.targetPest,
    windKmh: r.windKmh ? r.windKmh.toFixed(1) : null,
    tempC: r.tempC ? r.tempC.toFixed(1) : null,
    preHarvestDays: r.preHarvestDays,
    notes: r.notes,
  }));

  const preHarvestAlert = computePreHarvestAlert(
    field.id,
    items.map((i) => ({
      operationDate: i.operationDate,
      productName: i.productName,
      preHarvestDays: i.preHarvestDays,
    })),
    refDate,
  );

  return {
    fieldId: field.id,
    fieldName: field.name,
    cropType: field.cropType,
    areaDecare: field.areaDecare.toFixed(2),
    customerId: field.customerId,
    customerName: field.customer.fullName,
    preHarvestAlert,
    items,
  };
}

export async function getSignedOperationPhotoUrl(params: {
  fileId: string;
  actor: SessionUser;
  driver?: StorageDriver;
}): Promise<{ url: string; expiresInSec: number; mime: string }> {
  return getSignedFileUrl({
    fileId: params.fileId,
    actor: params.actor,
    driver: params.driver,
    canAccess: async (asset, actor) => {
      if (asset.ownerType !== OPERATION_PHOTO_OWNER_TYPE) {
        return false;
      }
      const op = await db.sprayingOperation.findFirst({
        where: { id: asset.ownerId, deletedAt: null },
        select: { id: true, operatorId: true, customerId: true },
      });
      if (!op) return false;
      if (actor.role === "ADMIN") return true;
      if (actor.role === "OPERATOR") return op.operatorId === actor.id;
      if (actor.role === "CUSTOMER") {
        const customer = await db.customer.findFirst({
          where: { userId: actor.id, deletedAt: null },
          select: { id: true },
        });
        return Boolean(customer && customer.id === op.customerId);
      }
      return false;
    },
  });
}
