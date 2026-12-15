import { db } from "@/lib/db";
import { AppError } from "@/server/action";

export interface CustomerKvkkExportPayload {
  exportedAt: string;
  kvkkNotice: string;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    email: string | null;
    region: string;
    tags: string[];
    notes: string;
    reminderOptOut: boolean;
    consentAt: string | null;
    createdAt: string;
  };
  fields: Array<{
    id: string;
    name: string;
    areaDecare: string;
    cropType: string;
    locationText: string;
    lat: string | null;
    lng: string | null;
    sensitiveNeighborNote: string | null;
  }>;
  appointments: Array<{
    id: string;
    date: string;
    timeSlot: string;
    estimatedDecare: string;
    serviceType: string;
    status: string;
  }>;
  operations: Array<{
    id: string;
    operationDate: string;
    sprayedDecare: string;
    durationHours: string;
    status: string;
    totalAmount: string;
  }>;
  receivables: Array<{
    id: string;
    totalAmount: string;
    dueType: string;
    dueDate: string | null;
    createdAt: string;
  }>;
  payments: Array<{
    id: string;
    date: string;
    amount: string;
    method: string;
    description: string;
  }>;
}

export async function exportCustomerKvkkData(
  customerId: string,
): Promise<CustomerKvkkExportPayload> {
  const customer = await db.customer.findUnique({
    where: { id: customerId },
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
      createdAt: true,
      fields: {
        orderBy: { createdAt: "desc" },
        take: 200,
        select: {
          id: true,
          name: true,
          areaDecare: true,
          cropType: true,
          locationText: true,
          lat: true,
          lng: true,
          sensitiveNeighborNote: true,
        },
      },
      appointments: {
        orderBy: { date: "desc" },
        take: 200,
        select: {
          id: true,
          date: true,
          timeSlot: true,
          estimatedDecare: true,
          serviceType: true,
          status: true,
        },
      },
      operations: {
        orderBy: { operationDate: "desc" },
        take: 200,
        select: {
          id: true,
          operationDate: true,
          sprayedDecare: true,
          durationHours: true,
          status: true,
          totalAmount: true,
        },
      },
      receivables: {
        orderBy: { createdAt: "desc" },
        take: 200,
        select: {
          id: true,
          totalAmount: true,
          dueType: true,
          dueDate: true,
          createdAt: true,
        },
      },
      transactions: {
        where: { deletedAt: null },
        orderBy: { date: "desc" },
        take: 200,
        select: {
          id: true,
          date: true,
          amount: true,
          method: true,
          description: true,
        },
      },
    },
  });

  if (!customer) {
    throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  }

  return {
    exportedAt: new Date().toISOString(),
    kvkkNotice:
      "6698 sayılı KVKK uyarınca veri sahibi başvurusu kapsamında hazırlanmıştır.",
    customer: {
      id: customer.id,
      fullName: customer.fullName,
      phone: customer.phone,
      email: customer.email,
      region: customer.region,
      tags: customer.tags,
      notes: customer.notes,
      reminderOptOut: customer.reminderOptOut,
      consentAt: customer.consentAt ? customer.consentAt.toISOString() : null,
      createdAt: customer.createdAt.toISOString(),
    },
    fields: customer.fields.map((f) => ({
      id: f.id,
      name: f.name,
      areaDecare: f.areaDecare.toString(),
      cropType: f.cropType,
      locationText: f.locationText,
      lat: f.lat ? f.lat.toString() : null,
      lng: f.lng ? f.lng.toString() : null,
      sensitiveNeighborNote: f.sensitiveNeighborNote,
    })),
    appointments: customer.appointments.map((a) => ({
      id: a.id,
      date: a.date.toISOString().slice(0, 10),
      timeSlot: a.timeSlot,
      estimatedDecare: a.estimatedDecare.toString(),
      serviceType: a.serviceType,
      status: a.status,
    })),
    operations: customer.operations.map((o) => ({
      id: o.id,
      operationDate: o.operationDate.toISOString().slice(0, 10),
      sprayedDecare: o.sprayedDecare.toString(),
      durationHours: o.durationHours.toString(),
      status: o.status,
      totalAmount: o.totalAmount.toString(),
    })),
    receivables: customer.receivables.map((r) => ({
      id: r.id,
      totalAmount: r.totalAmount.toString(),
      dueType: r.dueType,
      dueDate: r.dueDate ? r.dueDate.toISOString().slice(0, 10) : null,
      createdAt: r.createdAt.toISOString(),
    })),
    payments: customer.transactions.map((t) => ({
      id: t.id,
      date: t.date.toISOString().slice(0, 10),
      amount: t.amount.toString(),
      method: t.method,
      description: t.description,
    })),
  };
}

export async function anonymizeCustomerRecord(
  customerId: string,
): Promise<{ id: string; previousName: string; hadPortalUser: boolean }> {
  const existing = await db.customer.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      fullName: true,
      userId: true,
      tags: true,
    },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  }
  if (existing.tags.includes("KVKK_ANONIM")) {
    throw new AppError("CONFLICT", "Bu müşteri kaydı zaten anonimleştirilmiş.");
  }

  const shortTag = customerId.slice(-8).toUpperCase();
  const now = new Date();

  await db.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: customerId },
      data: {
        fullName: `Anonim Müşteri #${shortTag}`,
        phone: `ANON-${shortTag}`,
        email: null,
        region: "Anonimleştirildi",
        tags: ["KVKK_ANONIM"],
        notes: "",
        reminderOptOut: true,
        userId: null,
        deletedAt: now,
      },
    });

    await tx.field.updateMany({
      where: { customerId },
      data: {
        locationText: "",
        lat: null,
        lng: null,
        sensitiveNeighborNote: null,
        deletedAt: now,
      },
    });

    await tx.customerPortalInvite.deleteMany({
      where: { customerId },
    });

    if (existing.userId) {
      await tx.session.deleteMany({
        where: { userId: existing.userId },
      });
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          isActive: false,
          name: `Anonim Kullanıcı #${shortTag}`,
          email: `anon-${shortTag.toLowerCase()}@anonymized.local`,
        },
      });
    }
  });

  return {
    id: existing.id,
    previousName: existing.fullName,
    hadPortalUser: Boolean(existing.userId),
  };
}
