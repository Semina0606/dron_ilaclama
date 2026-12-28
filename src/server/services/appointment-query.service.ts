import { db } from "@/lib/db";
import { parseDateOnly, toDateOnlyString } from "@/lib/date";
import { AppError } from "@/server/action";
import type {
  AppointmentDTO,
  BlockedDateDTO,
} from "@/server/services/appointment.service";

export interface AppointmentListResult {
  items: AppointmentDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  pendingCount: number;
}

function mapAppointmentRow(row: {
  id: string;
  customerId: string | null;
  fieldId: string | null;
  date: Date;
  timeSlot: "MORNING" | "NOON" | "AFTERNOON";
  estimatedDecare: { toString: () => string };
  serviceType: string;
  status: "PENDING" | "APPROVED" | "COMPLETED" | "CANCELLED";
  source: "ADMIN" | "PORTAL" | "PUBLIC";
  cancelReason: string | null;
  preferredNote: string | null;
  leadFullName: string | null;
  leadPhone: string | null;
  leadEmail: string | null;
  leadRegion: string | null;
  createdAt: Date;
  customer: {
    fullName: string;
    phone: string;
    email: string | null;
    region: string;
  } | null;
  field: {
    name: string;
    locationText: string;
  } | null;
}): AppointmentDTO {
  return {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customer?.fullName ?? row.leadFullName ?? "İsimsiz Talep",
    customerPhone: row.customer?.phone ?? row.leadPhone ?? "",
    customerEmail: row.customer?.email ?? row.leadEmail ?? null,
    customerRegion: row.customer?.region ?? row.leadRegion ?? "",
    fieldId: row.fieldId,
    fieldName: row.field?.name ?? null,
    fieldLocation: row.field?.locationText ?? row.customer?.region ?? row.leadRegion ?? "",
    date: toDateOnlyString(row.date),
    timeSlot: row.timeSlot,
    estimatedDecare: row.estimatedDecare.toString(),
    serviceType: row.serviceType,
    status: row.status,
    source: row.source,
    cancelReason: row.cancelReason,
    preferredNote: row.preferredNote,
    createdAt: row.createdAt.toISOString(),
  };
}

const APPOINTMENT_SELECT = {
  id: true,
  customerId: true,
  fieldId: true,
  date: true,
  timeSlot: true,
  estimatedDecare: true,
  serviceType: true,
  status: true,
  source: true,
  cancelReason: true,
  preferredNote: true,
  leadFullName: true,
  leadPhone: true,
  leadEmail: true,
  leadRegion: true,
  createdAt: true,
  customer: {
    select: { fullName: true, phone: true, email: true, region: true },
  },
  field: {
    select: { name: true, locationText: true },
  },
} as const;

export async function listAppointments(params: {
  organizationId?: string;
  page?: number;
  pageSize?: number;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  customerId?: string;
}): Promise<AppointmentListResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(5, Math.floor(params.pageSize ?? 20)));
  const validStatuses = ["PENDING", "APPROVED", "COMPLETED", "CANCELLED"];
  const statusFilter =
    params.status && validStatuses.includes(params.status)
      ? (params.status as "PENDING" | "APPROVED" | "COMPLETED" | "CANCELLED")
      : undefined;

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (params.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(params.dateFrom)) {
    dateFilter.gte = parseDateOnly(params.dateFrom);
  }
  if (params.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(params.dateTo)) {
    dateFilter.lte = parseDateOnly(params.dateTo);
  }

  const where = {
    deletedAt: null,
    ...(params.organizationId ? { organizationId: params.organizationId } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(params.customerId ? { customerId: params.customerId } : {}),
    ...(dateFilter.gte || dateFilter.lte ? { date: dateFilter } : {}),
  };

  const [total, rows, pendingCount] = await Promise.all([
    db.appointment.count({ where }),
    db.appointment.findMany({
      where,
      select: APPOINTMENT_SELECT,
      orderBy: [{ date: "asc" }, { timeSlot: "asc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.appointment.count({
      where: {
        deletedAt: null,
        status: "PENDING",
        ...(params.organizationId ? { organizationId: params.organizationId } : {}),
      },
    }),
  ]);

  return {
    items: rows.map(mapAppointmentRow),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    pendingCount,
  };
}

export async function listAppointmentsForMonth(
  yearMonth: string, // YYYY-MM
  organizationId?: string,
): Promise<AppointmentDTO[]> {
  const match = /^(\d{4})-(\d{2})$/.exec(yearMonth);
  if (!match) return [];
  const y = Number(match[1]);
  const m = Number(match[2]);
  const start = new Date(Date.UTC(y, m - 1, 1));
  const end = new Date(Date.UTC(y, m, 0));

  const rows = await db.appointment.findMany({
    where: {
      deletedAt: null,
      ...(organizationId ? { organizationId } : {}),
      date: { gte: start, lte: end },
    },
    select: APPOINTMENT_SELECT,
    orderBy: [{ date: "asc" }, { timeSlot: "asc" }],
    take: 300,
  });

  return rows.map(mapAppointmentRow);
}

export async function countPendingAppointments(
  organizationId?: string,
): Promise<number> {
  return db.appointment.count({
    where: {
      deletedAt: null,
      status: "PENDING",
      ...(organizationId ? { organizationId } : {}),
    },
  });
}

export async function listBlockedDates(): Promise<BlockedDateDTO[]> {
  const rows = await db.blockedDate.findMany({
    orderBy: { date: "asc" },
    take: 100,
    select: { id: true, date: true, reason: true },
  });
  return rows.map((r) => ({
    id: r.id,
    date: toDateOnlyString(r.date),
    reason: r.reason,
  }));
}

export async function createBlockedDateRecord(params: {
  dateStr: string;
  reason: string;
  createdById: string;
}): Promise<BlockedDateDTO> {
  const date = parseDateOnly(params.dateStr);
  const existing = await db.blockedDate.findUnique({
    where: { date },
    select: { id: true },
  });
  if (existing) {
    throw new AppError("CONFLICT", "Bu tarih zaten kapalı gün olarak tanımlı.");
  }

  const created = await db.blockedDate.create({
    data: { date, reason: params.reason, createdById: params.createdById },
    select: { id: true, date: true, reason: true },
  });

  return {
    id: created.id,
    date: toDateOnlyString(created.date),
    reason: created.reason,
  };
}

export async function deleteBlockedDateRecord(id: string) {
  const existing = await db.blockedDate.findUnique({
    where: { id },
    select: { id: true, date: true, reason: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Kapalı gün kaydı bulunamadı.");
  }
  await db.blockedDate.delete({ where: { id } });
  return existing;
}

export async function convertLeadAppointmentToCustomer(params: {
  appointmentId: string;
  regionOverride?: string;
}): Promise<{ customerId: string; createdNewCustomer: boolean }> {
  return db.$transaction(async (tx) => {
    const appt = await tx.appointment.findFirst({
      where: { id: params.appointmentId, deletedAt: null },
      select: {
        id: true,
        customerId: true,
        leadFullName: true,
        leadPhone: true,
        leadEmail: true,
        leadRegion: true,
      },
    });
    if (!appt) {
      throw new AppError("NOT_FOUND", "Randevu bulunamadı.");
    }
    if (appt.customerId) {
      throw new AppError("CONFLICT", "Bu randevu zaten bir müşteriye bağlı.");
    }
    if (!appt.leadFullName || !appt.leadPhone) {
      throw new AppError(
        "VALIDATION",
        "Talep üzerinde müşteri oluşturmak için ad ve telefon eksik.",
      );
    }

    const existing = await tx.customer.findFirst({
      where: { phone: appt.leadPhone, deletedAt: null },
      select: { id: true },
    });

    if (existing) {
      await tx.appointment.update({
        where: { id: appt.id },
        data: { customerId: existing.id },
      });
      return { customerId: existing.id, createdNewCustomer: false };
    }

    const created = await tx.customer.create({
      data: {
        fullName: appt.leadFullName,
        phone: appt.leadPhone,
        email: appt.leadEmail,
        region: params.regionOverride || appt.leadRegion || "Belirtilmedi",
        consentAt: new Date(),
      },
      select: { id: true },
    });

    await tx.appointment.update({
      where: { id: appt.id },
      data: { customerId: created.id },
    });

    return { customerId: created.id, createdNewCustomer: true };
  });
}

export async function listActiveCustomersForSelect(
  organizationId?: string,
): Promise<
  Array<{
    id: string;
    fullName: string;
    region: string;
    fields: Array<{ id: string; name: string; areaDecare: string; cropType: string }>;
  }>
> {
  const rows = await db.customer.findMany({
    where: {
      deletedAt: null,
      ...(organizationId ? { organizationId } : {}),
    },
    orderBy: { fullName: "asc" },
    take: 200,
    select: {
      id: true,
      fullName: true,
      region: true,
      fields: {
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        select: { id: true, name: true, areaDecare: true, cropType: true },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    fullName: r.fullName,
    region: r.region,
    fields: r.fields.map((f) => ({
      id: f.id,
      name: f.name,
      areaDecare: f.areaDecare.toString(),
      cropType: f.cropType,
    })),
  }));
}
