import { db } from "@/lib/db";
import type {
  CreateFieldInput,
  UpdateFieldInput,
} from "@/lib/validators/customer";
import { AppError } from "@/server/action";

export async function createFieldRecord(
  input: CreateFieldInput,
  organizationId?: string,
) {
  const customer = await db.customer.findFirst({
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
  });
  if (!customer) {
    throw new AppError("NOT_FOUND", "Bağlı müşteri kaydı bulunamadı.");
  }

  return db.field.create({
    data: {
      organizationId: organizationId || customer.organizationId,
      customerId: input.customerId,
      name: input.name,
      areaDecare: input.areaDecare,
      cropType: input.cropType,
      locationText: input.locationText,
      lat: input.lat,
      lng: input.lng,
      sensitiveNeighborNote: input.sensitiveNeighborNote,
    },
    select: {
      id: true,
      customerId: true,
      name: true,
      areaDecare: true,
      cropType: true,
    },
  });
}

export async function updateFieldRecord(input: UpdateFieldInput) {
  const existing = await db.field.findFirst({
    where: { id: input.id, customerId: input.customerId, deletedAt: null },
    select: { id: true, name: true, areaDecare: true, cropType: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Tarla kaydı bulunamadı.");
  }

  const updated = await db.field.update({
    where: { id: input.id },
    data: {
      name: input.name,
      areaDecare: input.areaDecare,
      cropType: input.cropType,
      locationText: input.locationText,
      lat: input.lat,
      lng: input.lng,
      sensitiveNeighborNote: input.sensitiveNeighborNote,
    },
    select: { id: true, name: true, areaDecare: true, cropType: true },
  });

  return { previous: existing, updated };
}

export async function softDeleteFieldRecord(id: string, customerId: string) {
  const existing = await db.field.findFirst({
    where: { id, customerId, deletedAt: null },
    select: { id: true, name: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Tarla kaydı bulunamadı.");
  }

  await db.field.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  return existing;
}
