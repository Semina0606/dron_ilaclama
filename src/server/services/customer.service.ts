import { Decimal } from "decimal.js";
import { db } from "@/lib/db";
import type {
  CreateCustomerInput,
  UpdateCustomerInput,
} from "@/lib/validators/customer";
import { AppError } from "@/server/action";

export interface CustomerListItemDTO {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  region: string;
  tags: string[];
  notes: string;
  reminderOptOut: boolean;
  consentAt: string | null;
  hasPortalAccess: boolean;
  fieldCount: number;
  totalDecare: string;
  createdAt: string;
}

export interface CustomerListResult {
  items: CustomerListItemDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  regions: string[];
}

export interface FieldDTO {
  id: string;
  customerId: string;
  name: string;
  areaDecare: string;
  cropType: string;
  locationText: string;
  lat: string | null;
  lng: string | null;
  sensitiveNeighborNote: string | null;
  createdAt: string;
}

export interface CustomerAppointmentSummaryDTO {
  id: string;
  date: string;
  timeSlot: "MORNING" | "NOON" | "AFTERNOON";
  estimatedDecare: string;
  serviceType: string;
  status: "PENDING" | "APPROVED" | "COMPLETED" | "CANCELLED";
  fieldName: string | null;
  cancelReason: string | null;
}

export interface CustomerDetailDTO extends CustomerListItemDTO {
  userEmail: string | null;
  pendingInviteExpiresAt: string | null;
  fields: FieldDTO[];
  appointments: CustomerAppointmentSummaryDTO[];
}

export async function listCustomers(params: {
  organizationId?: string;
  page?: number;
  pageSize?: number;
  query?: string;
  tag?: string;
  region?: string;
}): Promise<CustomerListResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(5, Math.floor(params.pageSize ?? 20)));
  const q = params.query?.trim() ?? "";
  const tag = params.tag?.trim() ?? "";
  const region = params.region?.trim() ?? "";

  const where = {
    deletedAt: null,
    ...(params.organizationId ? { organizationId: params.organizationId } : {}),
    ...(q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" as const } },
            { phone: { contains: q.replace(/\D/g, "") || q } },
            { region: { contains: q, mode: "insensitive" as const } },
            { email: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(tag ? { tags: { has: tag } } : {}),
    ...(region ? { region: { equals: region, mode: "insensitive" as const } } : {}),
  };

  const [total, rows, regionRows] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        region: true,
        tags: true,
        notes: true,
        reminderOptOut: true,
        consentAt: true,
        userId: true,
        createdAt: true,
        fields: {
          where: { deletedAt: null },
          select: { areaDecare: true },
        },
      },
      orderBy: [{ fullName: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.customer.findMany({
      where: {
        deletedAt: null,
        ...(params.organizationId ? { organizationId: params.organizationId } : {}),
        region: { not: "" },
      },
      distinct: ["region"],
      select: { region: true },
      orderBy: { region: "asc" },
      take: 100,
    }),
  ]);

  const items: CustomerListItemDTO[] = rows.map((row) => {
    const sumDecare = row.fields.reduce(
      (acc, f) => acc.plus(f.areaDecare.toString()),
      new Decimal(0),
    );
    return {
      id: row.id,
      fullName: row.fullName,
      phone: row.phone,
      email: row.email,
      region: row.region,
      tags: row.tags,
      notes: row.notes,
      reminderOptOut: row.reminderOptOut,
      consentAt: row.consentAt ? row.consentAt.toISOString() : null,
      hasPortalAccess: Boolean(row.userId),
      fieldCount: row.fields.length,
      totalDecare: sumDecare.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
      createdAt: row.createdAt.toISOString(),
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    regions: regionRows.map((r) => r.region),
  };
}

export async function getCustomerDetail(
  customerId: string,
  organizationId?: string,
): Promise<CustomerDetailDTO | null> {
  const row = await db.customer.findFirst({
    where: {
      id: customerId,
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
    select: {
      id: true,
      fullName: true,
      phone: true,
      email: true,
      region: true,
      tags: true,
      notes: true,
      reminderOptOut: true,
      consentAt: true,
      userId: true,
      createdAt: true,
      user: { select: { email: true } },
      portalInvites: {
        where: { usedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { expiresAt: true },
      },
      fields: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: {
          id: true,
          customerId: true,
          name: true,
          areaDecare: true,
          cropType: true,
          locationText: true,
          lat: true,
          lng: true,
          sensitiveNeighborNote: true,
          createdAt: true,
        },
      },
      appointments: {
        where: {
          deletedAt: null,
          ...(organizationId ? { organizationId } : {}),
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 50,
        select: {
          id: true,
          date: true,
          timeSlot: true,
          estimatedDecare: true,
          serviceType: true,
          status: true,
          cancelReason: true,
          field: { select: { name: true } },
        },
      },
    },
  });

  if (!row) return null;

  const totalDecare = row.fields
    .reduce((acc, f) => acc.plus(f.areaDecare.toString()), new Decimal(0))
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
    .toFixed(2);

  return {
    id: row.id,
    fullName: row.fullName,
    phone: row.phone,
    email: row.email,
    region: row.region,
    tags: row.tags,
    notes: row.notes,
    reminderOptOut: row.reminderOptOut,
    consentAt: row.consentAt ? row.consentAt.toISOString() : null,
    hasPortalAccess: Boolean(row.userId),
    userEmail: row.user?.email ?? null,
    pendingInviteExpiresAt: row.portalInvites[0]?.expiresAt.toISOString() ?? null,
    fieldCount: row.fields.length,
    totalDecare,
    createdAt: row.createdAt.toISOString(),
    fields: row.fields.map((f) => ({
      id: f.id,
      customerId: f.customerId,
      name: f.name,
      areaDecare: f.areaDecare.toString(),
      cropType: f.cropType,
      locationText: f.locationText,
      lat: f.lat ? f.lat.toString() : null,
      lng: f.lng ? f.lng.toString() : null,
      sensitiveNeighborNote: f.sensitiveNeighborNote,
      createdAt: f.createdAt.toISOString(),
    })),
    appointments: row.appointments.map((a) => ({
      id: a.id,
      date: a.date.toISOString().slice(0, 10),
      timeSlot: a.timeSlot,
      estimatedDecare: a.estimatedDecare.toString(),
      serviceType: a.serviceType,
      status: a.status,
      fieldName: a.field?.name ?? null,
      cancelReason: a.cancelReason,
    })),
  };
}

export async function createCustomerRecord(
  input: CreateCustomerInput,
  organizationId?: string,
) {
  const existing = await db.customer.findFirst({
    where: {
      phone: input.phone,
      deletedAt: null,
      ...(organizationId ? { organizationId } : {}),
    },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(
      "CONFLICT",
      "Bu telefon numarasıyla kayıtlı aktif bir müşteri zaten mevcut.",
    );
  }

  return db.customer.create({
    data: {
      ...(organizationId ? { organizationId } : {}),
      fullName: input.fullName,
      phone: input.phone,
      email: input.email ?? null,
      region: input.region,
      tags: input.tags,
      notes: input.notes,
      reminderOptOut: input.reminderOptOut,
      consentAt: new Date(),
    },
    select: { id: true, fullName: true, phone: true, region: true, tags: true },
  });
}

export async function updateCustomerRecord(input: UpdateCustomerInput) {
  const existing = await db.customer.findFirst({
    where: { id: input.id, deletedAt: null },
    select: {
      id: true,
      fullName: true,
      phone: true,
      email: true,
      region: true,
      tags: true,
      reminderOptOut: true,
      consentAt: true,
    },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  }

  const duplicate = await db.customer.findFirst({
    where: {
      phone: input.phone,
      deletedAt: null,
      id: { not: input.id },
    },
    select: { id: true },
  });
  if (duplicate) {
    throw new AppError(
      "CONFLICT",
      "Bu telefon numarası başka bir aktif müşteride kayıtlı.",
    );
  }

  const updated = await db.customer.update({
    where: { id: input.id },
    data: {
      fullName: input.fullName,
      phone: input.phone,
      email: input.email ?? null,
      region: input.region,
      tags: input.tags,
      notes: input.notes,
      reminderOptOut: input.reminderOptOut,
      ...(input.kvkkConsent && !existing.consentAt
        ? { consentAt: new Date() }
        : {}),
    },
    select: { id: true, fullName: true, phone: true, region: true, tags: true },
  });

  return { previous: existing, updated };
}

export async function softDeleteCustomerRecord(customerId: string) {
  const existing = await db.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: { id: true, fullName: true, region: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  }

  const now = new Date();
  await db.$transaction([
    db.customer.update({
      where: { id: customerId },
      data: { deletedAt: now },
    }),
    db.field.updateMany({
      where: { customerId, deletedAt: null },
      data: { deletedAt: now },
    }),
  ]);

  return existing;
}

export {
  createFieldRecord,
  softDeleteFieldRecord,
  updateFieldRecord,
} from "@/server/services/field.service";

export async function countActiveCustomers(): Promise<number> {
  return db.customer.count({ where: { deletedAt: null } });
}
