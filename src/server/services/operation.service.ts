import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parseDateOnly } from "@/lib/date";
import { calculateOperationPrice, PricingError } from "@/lib/pricing";
import type {
  CreateOperationInput,
  OperatorUpdateOperationInput,
  UpdateOperationAdminInput,
} from "@/lib/validators/operation";
import { AppError } from "@/server/action";
import type { SessionUser } from "@/server/dal/guards";
import {
  assertOperationActorAccess,
  OPERATION_INCLUDE,
  OPERATION_PHOTO_OWNER_TYPE,
  serializeOperation,
  type OperationDTO,
  type OperationPhotoDTO,
  type OperationStatusValue,
} from "@/server/services/operation-types";
import {
  cancelReceivableForOperationInTx,
  createReceivableForOperationInTx,
} from "@/server/services/finance.service";
import {
  applyOperationDroneHoursInTx,
  reverseOperationDroneHoursInTx,
} from "@/server/services/fleet.service";
import { resolveEffectiveRatesForCustomer } from "@/server/services/pricing.service";
import {
  recordStockMovementInTx,
  reverseOperationStockMovementsInTx,
} from "@/server/services/stock.service";
import {
  getSignedFileUrl,
  uploadPrivateFile,
} from "@/server/services/storage.service";

export {
  assertOperationActorAccess,
  OPERATION_PHOTO_OWNER_TYPE,
  serializeOperation,
  type ChemicalSupplierValue,
  type OperationDTO,
  type OperationPhotoDTO,
  type OperationPricingDTO,
  type OperationStatusValue,
  type PaymentDueTypeValue,
} from "@/server/services/operation-types";

function computeOrThrow(params: Parameters<typeof calculateOperationPrice>[0]) {
  try {
    return calculateOperationPrice(params);
  } catch (err) {
    if (err instanceof PricingError) {
      throw new AppError("VALIDATION", err.message);
    }
    throw err;
  }
}

export async function createOperationRecord(
  input: CreateOperationInput,
  organizationId?: string,
): Promise<{ created: OperationDTO }> {
  const [customer, field, operator] = await Promise.all([
    db.customer.findFirst({
      where: {
        id: input.customerId,
        deletedAt: null,
        ...(organizationId
          ? {
              OR: [
                { organizationId },
                { appointments: { some: { organizationId, deletedAt: null } } },
              ],
            }
          : {}),
      },
      select: { id: true, organizationId: true },
    }),
    db.field.findFirst({
      where: { id: input.fieldId, customerId: input.customerId, deletedAt: null },
      select: { id: true },
    }),
    db.user.findFirst({
      where: {
        id: input.operatorId,
        isActive: true,
        role: { in: ["ADMIN", "OPERATOR"] },
        ...(organizationId ? { organizationId } : {}),
      },
      select: { id: true },
    }),
  ]);

  if (!customer) throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  if (!field) {
    throw new AppError(
      "VALIDATION",
      "Seçilen tarla bu müşteriye ait değil veya bulunamadı.",
    );
  }
  if (!operator) {
    throw new AppError("VALIDATION", "Seçilen operatör aktif değil veya bulunamadı.");
  }

  if (input.appointmentId) {
    const appt = await db.appointment.findFirst({
      where: { id: input.appointmentId, deletedAt: null },
      select: { id: true, status: true, operation: { select: { id: true } } },
    });
    if (!appt) throw new AppError("NOT_FOUND", "Bağlanacak randevu bulunamadı.");
    if (appt.status !== "APPROVED") {
      throw new AppError(
        "VALIDATION",
        "Yalnızca onaylı randevulardan operasyon oluşturulabilir.",
      );
    }
    if (appt.operation) {
      throw new AppError(
        "CONFLICT",
        "Bu randevu için zaten bir operasyon kaydı oluşturulmuş.",
      );
    }
  }

  const rates = await resolveEffectiveRatesForCustomer(
    input.customerId,
    input.operationDate,
  );
  const effectiveHourlyRate = input.hourlyRateOverride ?? rates.hourlyRate;
  const effectiveDecareRate = input.decareRateOverride ?? rates.decareRate;
  const effectivePriceSource =
    input.totalAmountOverride !== null
      ? "MANUAL_TOTAL"
      : input.hourlyRateOverride !== null || input.decareRateOverride !== null
        ? "CUSTOM"
        : rates.priceSource;

  const calc = computeOrThrow({
    pricingModel: input.pricingModel,
    sprayedDecare: input.sprayedDecare,
    durationHours: input.durationHours,
    travelHours: input.travelHours,
    billableTravel: input.billableTravel,
    hourlyRate: effectiveHourlyRate,
    decareRate: effectiveDecareRate,
    vatRate: rates.vatRate,
    vatMode: rates.vatMode,
    extraFee: input.extraFee,
    discount: input.discount,
    totalAmountOverride: input.totalAmountOverride,
  });

  const resolvedOrgId = organizationId || customer.organizationId;

  const row = await db.$transaction(async (tx) => {
    const createdOp = await tx.sprayingOperation.create({
      data: {
        organizationId: resolvedOrgId,
        customerId: input.customerId,
        fieldId: input.fieldId,
        appointmentId: input.appointmentId,
        operatorId: input.operatorId,
        droneId: input.droneId ?? null,
        operationDate: parseDateOnly(input.operationDate),
        durationHours: new Prisma.Decimal(input.durationHours),
        travelHours:
          input.travelHours !== null ? new Prisma.Decimal(input.travelHours) : null,
        billableTravel: input.billableTravel,
        sprayedDecare: new Prisma.Decimal(input.sprayedDecare),
        pricingModel: input.pricingModel,
        hourlyRateSnapshot: new Prisma.Decimal(calc.hourlyRate),
        decareRateSnapshot: new Prisma.Decimal(calc.decareRate),
        vatRateSnapshot: new Prisma.Decimal(calc.vatRate),
        vatModeSnapshot: calc.vatMode,
        priceSource: effectivePriceSource,
        extraFee: new Prisma.Decimal(calc.extraFee),
        extraFeeNote: input.extraFeeNote || null,
        discount: new Prisma.Decimal(calc.discount),
        subtotal: new Prisma.Decimal(calc.subtotal),
        vatAmount: new Prisma.Decimal(calc.vatAmount),
        totalAmount: new Prisma.Decimal(calc.totalAmount),
        dueType: input.dueType,
        paymentDueDate: input.paymentDueDate
          ? parseDateOnly(input.paymentDueDate)
          : null,
        chemicalSuppliedBy: input.chemicalSuppliedBy,
        weatherWindKmh:
          input.weatherWindKmh !== null && input.weatherWindKmh !== undefined
            ? new Prisma.Decimal(input.weatherWindKmh)
            : null,
        weatherTempC:
          input.weatherTempC !== null && input.weatherTempC !== undefined
            ? new Prisma.Decimal(input.weatherTempC)
            : null,
        status: "PLANNED",
        notes: input.notes || null,
      },
      include: OPERATION_INCLUDE,
    });

    if (input.chemicalUsages && input.chemicalUsages.length > 0) {
      for (const usage of input.chemicalUsages) {
        await recordStockMovementInTx(tx, {
          chemicalStockId: usage.chemicalStockId,
          type: "OUT",
          quantity: usage.quantity,
          operationId: createdOp.id,
          reason: `Operasyon ilaç kullanımı (${createdOp.field.name})`,
        });
      }
    }

    return createdOp;
  });

  return { created: serializeOperation(row, true) };
}

export async function updateOperationAdminRecord(
  input: UpdateOperationAdminInput,
): Promise<{ previous: OperationDTO; updated: OperationDTO }> {
  const existing = await db.sprayingOperation.findFirst({
    where: { id: input.id, deletedAt: null },
    include: OPERATION_INCLUDE,
  });
  if (!existing) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
    throw new AppError(
      "CONFLICT",
      "Tamamlanmış veya iptal edilmiş operasyonlar düzenlenemez.",
    );
  }

  const operator = await db.user.findFirst({
    where: {
      id: input.operatorId,
      isActive: true,
      role: { in: ["ADMIN", "OPERATOR"] },
    },
    select: { id: true },
  });
  if (!operator) {
    throw new AppError("VALIDATION", "Seçilen operatör aktif değil veya bulunamadı.");
  }

  const effectiveHourlyRate =
    input.hourlyRateOverride ?? existing.hourlyRateSnapshot.toFixed(2);
  const effectiveDecareRate =
    input.decareRateOverride ?? existing.decareRateSnapshot.toFixed(2);
  const fallbackSource =
    existing.priceSource === "MANUAL_TOTAL" ? "GENERAL" : existing.priceSource;
  const effectivePriceSource =
    input.totalAmountOverride !== null
      ? "MANUAL_TOTAL"
      : input.hourlyRateOverride !== null || input.decareRateOverride !== null
        ? "CUSTOM"
        : fallbackSource;

  const calc = computeOrThrow({
    pricingModel: input.pricingModel,
    sprayedDecare: input.sprayedDecare,
    durationHours: input.durationHours,
    travelHours: input.travelHours,
    billableTravel: input.billableTravel,
    hourlyRate: effectiveHourlyRate,
    decareRate: effectiveDecareRate,
    vatRate: existing.vatRateSnapshot.toFixed(2),
    vatMode: existing.vatModeSnapshot,
    extraFee: input.extraFee,
    discount: input.discount,
    totalAmountOverride: input.totalAmountOverride,
  });

  const updatedRow = await db.sprayingOperation.update({
    where: { id: existing.id },
    data: {
      operatorId: input.operatorId,
      droneId: input.droneId ?? null,
      operationDate: parseDateOnly(input.operationDate),
      durationHours: new Prisma.Decimal(input.durationHours),
      travelHours:
        input.travelHours !== null ? new Prisma.Decimal(input.travelHours) : null,
      billableTravel: input.billableTravel,
      sprayedDecare: new Prisma.Decimal(input.sprayedDecare),
      pricingModel: input.pricingModel,
      hourlyRateSnapshot: new Prisma.Decimal(calc.hourlyRate),
      decareRateSnapshot: new Prisma.Decimal(calc.decareRate),
      priceSource: effectivePriceSource,
      extraFee: new Prisma.Decimal(calc.extraFee),
      extraFeeNote: input.extraFeeNote || null,
      discount: new Prisma.Decimal(calc.discount),
      subtotal: new Prisma.Decimal(calc.subtotal),
      vatAmount: new Prisma.Decimal(calc.vatAmount),
      totalAmount: new Prisma.Decimal(calc.totalAmount),
      dueType: input.dueType,
      paymentDueDate: input.paymentDueDate
        ? parseDateOnly(input.paymentDueDate)
        : null,
      chemicalSuppliedBy: input.chemicalSuppliedBy,
      weatherWindKmh:
        input.weatherWindKmh !== null && input.weatherWindKmh !== undefined
          ? new Prisma.Decimal(input.weatherWindKmh)
          : null,
      weatherTempC:
        input.weatherTempC !== null && input.weatherTempC !== undefined
          ? new Prisma.Decimal(input.weatherTempC)
          : null,
      notes: input.notes || null,
    },
    include: OPERATION_INCLUDE,
  });

  return {
    previous: serializeOperation(existing, true),
    updated: serializeOperation(updatedRow, true),
  };
}

export async function operatorUpdateOperationRecord(
  input: OperatorUpdateOperationInput,
  actor: SessionUser,
): Promise<{ previous: OperationDTO; updated: OperationDTO }> {
  const existing = await db.sprayingOperation.findFirst({
    where: { id: input.id, deletedAt: null },
    include: OPERATION_INCLUDE,
  });
  if (!existing) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  assertOperationActorAccess(existing, actor);

  if (existing.status === "COMPLETED" || existing.status === "CANCELLED") {
    throw new AppError(
      "CONFLICT",
      "Tamamlanmış veya iptal edilmiş operasyonlar güncellenemez.",
    );
  }

  const calc = computeOrThrow({
    pricingModel: existing.pricingModel,
    sprayedDecare: input.sprayedDecare,
    durationHours: input.durationHours,
    travelHours: input.travelHours,
    billableTravel: existing.billableTravel,
    hourlyRate: existing.hourlyRateSnapshot.toFixed(2),
    decareRate: existing.decareRateSnapshot.toFixed(2),
    vatRate: existing.vatRateSnapshot.toFixed(2),
    vatMode: existing.vatModeSnapshot,
    extraFee: existing.extraFee.toFixed(2),
    discount: existing.discount.toFixed(2),
  });

  const updatedRow = await db.sprayingOperation.update({
    where: { id: existing.id },
    data: {
      durationHours: new Prisma.Decimal(input.durationHours),
      travelHours:
        input.travelHours !== null ? new Prisma.Decimal(input.travelHours) : null,
      sprayedDecare: new Prisma.Decimal(input.sprayedDecare),
      notes: input.notes || null,
      subtotal: new Prisma.Decimal(calc.subtotal),
      vatAmount: new Prisma.Decimal(calc.vatAmount),
      totalAmount: new Prisma.Decimal(calc.totalAmount),
    },
    include: OPERATION_INCLUDE,
  });

  const includePricing = actor.role === "ADMIN";
  return {
    previous: serializeOperation(existing, includePricing),
    updated: serializeOperation(updatedRow, includePricing),
  };
}

export async function startOperationRecord(
  id: string,
  actor: SessionUser,
): Promise<{ id: string; previousStatus: OperationStatusValue }> {
  const existing = await db.sprayingOperation.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, operatorId: true, status: true },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  assertOperationActorAccess(existing, actor);
  if (existing.status !== "PLANNED") {
    throw new AppError(
      "CONFLICT",
      "Yalnızca planlanan operasyonlar başlatılabilir.",
    );
  }
  await db.sprayingOperation.update({
    where: { id: existing.id },
    data: { status: "IN_PROGRESS" },
  });
  return { id: existing.id, previousStatus: existing.status };
}

export const MAX_OPERATION_PHOTOS = 6;

export async function completeOperationRecord(
  id: string,
  actor: SessionUser,
  options?: {
    sprayLog?: {
      productName: string;
      registrationNo: string | null;
      dosePerDecare: string;
      waterPerDecare: string;
      targetPest: string | null;
      windKmh: string | null;
      tempC: string | null;
      preHarvestDays: number | null;
      notes: string | null;
    } | null;
    followUp?: {
      dueDate: string;
      reason: string;
    } | null;
  },
): Promise<{
  id: string;
  customerId: string;
  fieldId: string;
  previousStatus: OperationStatusValue;
  receivableId: string | null;
  sprayLogId: string | null;
  followUpId: string | null;
}> {
  const existing = await db.sprayingOperation.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      customerId: true,
      fieldId: true,
      operatorId: true,
      droneId: true,
      droneHoursApplied: true,
      durationHours: true,
      status: true,
      appointmentId: true,
      totalAmount: true,
      dueType: true,
      paymentDueDate: true,
      operationDate: true,
    },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  assertOperationActorAccess(existing, actor);
  if (existing.status !== "PLANNED" && existing.status !== "IN_PROGRESS") {
    throw new AppError(
      "CONFLICT",
      "Yalnızca planlanan veya devam eden operasyonlar tamamlanabilir.",
    );
  }

  let receivableId: string | null = null;
  let sprayLogId: string | null = null;
  let followUpId: string | null = null;
  await db.$transaction(async (tx) => {
    const applyDroneHours = Boolean(existing.droneId && !existing.droneHoursApplied);
    await tx.sprayingOperation.update({
      where: { id: existing.id },
      data: {
        status: "COMPLETED",
        completedAt: new Date(),
        ...(applyDroneHours ? { droneHoursApplied: true } : {}),
        ...(options?.sprayLog?.windKmh
          ? { weatherWindKmh: new Prisma.Decimal(options.sprayLog.windKmh) }
          : {}),
        ...(options?.sprayLog?.tempC
          ? { weatherTempC: new Prisma.Decimal(options.sprayLog.tempC) }
          : {}),
      },
    });
    if (applyDroneHours && existing.droneId) {
      await applyOperationDroneHoursInTx(tx, {
        droneId: existing.droneId,
        durationHours: existing.durationHours,
      });
    }
    if (existing.appointmentId) {
      await tx.appointment.update({
        where: { id: existing.appointmentId },
        data: { status: "COMPLETED" },
      });
    }
    const rec = await createReceivableForOperationInTx(tx, {
      operationId: existing.id,
      customerId: existing.customerId,
      totalAmount: existing.totalAmount,
      dueType: existing.dueType,
      paymentDueDate: existing.paymentDueDate,
      operationDate: existing.operationDate,
    });
    receivableId = rec?.id ?? null;

    if (options?.sprayLog) {
      const log = await tx.sprayLog.create({
        data: {
          operationId: existing.id,
          productName: options.sprayLog.productName,
          registrationNo: options.sprayLog.registrationNo,
          dosePerDecare: new Prisma.Decimal(options.sprayLog.dosePerDecare),
          waterPerDecare: new Prisma.Decimal(options.sprayLog.waterPerDecare),
          targetPest: options.sprayLog.targetPest,
          windKmh: options.sprayLog.windKmh
            ? new Prisma.Decimal(options.sprayLog.windKmh)
            : null,
          tempC: options.sprayLog.tempC
            ? new Prisma.Decimal(options.sprayLog.tempC)
            : null,
          preHarvestDays: options.sprayLog.preHarvestDays,
          notes: options.sprayLog.notes,
          createdById: actor.id,
        },
        select: { id: true },
      });
      sprayLogId = log.id;
    }

    if (options?.followUp) {
      const fu = await tx.followUp.create({
        data: {
          fieldId: existing.fieldId,
          customerId: existing.customerId,
          operationId: existing.id,
          dueDate: parseDateOnly(options.followUp.dueDate),
          reason: options.followUp.reason,
          status: "OPEN",
          createdById: actor.id,
        },
        select: { id: true },
      });
      followUpId = fu.id;
    }
  });

  return {
    id: existing.id,
    customerId: existing.customerId,
    fieldId: existing.fieldId,
    previousStatus: existing.status,
    receivableId,
    sprayLogId,
    followUpId,
  };
}

export async function cancelOperationRecord(
  id: string,
  cancelReason: string,
): Promise<{
  id: string;
  customerId: string;
  previousStatus: OperationStatusValue;
}> {
  const existing = await db.sprayingOperation.findFirst({
    where: { id, deletedAt: null },
    select: {
      id: true,
      customerId: true,
      status: true,
      droneId: true,
      droneHoursApplied: true,
      durationHours: true,
    },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  if (existing.status === "CANCELLED") {
    throw new AppError("CONFLICT", "Bu operasyon zaten iptal edilmiş.");
  }

  await db.$transaction(async (tx) => {
    await cancelReceivableForOperationInTx(tx, existing.id);
    await reverseOperationStockMovementsInTx(tx, {
      operationId: existing.id,
      reason: cancelReason,
    });
    if (existing.droneId && existing.droneHoursApplied) {
      await reverseOperationDroneHoursInTx(tx, {
        droneId: existing.droneId,
        durationHours: existing.durationHours,
      });
    }
    await tx.sprayingOperation.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
        cancelReason,
        droneHoursApplied: false,
      },
    });
  });

  return {
    id: existing.id,
    customerId: existing.customerId,
    previousStatus: existing.status,
  };
}

export async function uploadOperationPhotoRecord(params: {
  operationId: string;
  buffer: Buffer;
  actor: SessionUser;
  tag?: "BEFORE" | "AFTER" | null;
}): Promise<OperationPhotoDTO> {
  const op = await db.sprayingOperation.findFirst({
    where: { id: params.operationId, deletedAt: null },
    select: { id: true, operatorId: true },
  });
  if (!op) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  assertOperationActorAccess(op, params.actor);

  const existingCount = await db.fileAsset.count({
    where: {
      ownerType: OPERATION_PHOTO_OWNER_TYPE,
      ownerId: op.id,
      deletedAt: null,
    },
  });
  if (existingCount >= MAX_OPERATION_PHOTOS) {
    throw new AppError(
      "VALIDATION",
      `Bir operasyona en fazla ${MAX_OPERATION_PHOTOS} fotoğraf eklenebilir.`,
    );
  }

  const asset = await uploadPrivateFile({
    buffer: params.buffer,
    ownerType: OPERATION_PHOTO_OWNER_TYPE,
    ownerId: op.id,
    uploadedById: params.actor.id,
    tag: params.tag ?? null,
  });

  const signed = await getSignedFileUrl({
    fileId: asset.id,
    actor: params.actor,
    canAccess: () => true,
  });

  const normalizedTag =
    asset.tag === "BEFORE" || asset.tag === "AFTER" ? asset.tag : null;

  return {
    id: asset.id,
    url: signed.url,
    mime: asset.mime,
    tag: normalizedTag,
    createdAt: asset.createdAt.toISOString(),
  };
}
