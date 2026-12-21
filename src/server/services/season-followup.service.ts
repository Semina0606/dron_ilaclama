import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  formatDateTR,
  getIstanbulTodayString,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import {
  parseCropFollowUpTemplates,
  type CropFollowUpTemplate,
} from "@/lib/day-plan-utils";
import {
  buildWhatsAppUrl,
  MESSAGE_TEMPLATE_META,
  renderMessageTemplate,
  type NotificationChannelKey,
} from "@/lib/notification-templates";
import type {
  CreateFollowUpInput,
  UpdateSeasonSettingsInput,
} from "@/lib/validators/season-plan";
import { AppError } from "@/server/action";
import type { SessionUser } from "@/server/dal/guards";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import { sendNotification } from "@/server/services/notification.service";

export interface SeasonSettingsDTO {
  seasonStartDate: string | null;
  seasonEndDate: string | null;
  dailyMaxHours: string;
  followUpCropTemplates: CropFollowUpTemplate[];
}

export interface SeasonSummaryDTO {
  seasonStart: string;
  seasonEnd: string;
  customerCount: number;
  totalDecare: string;
  operationCount: number;
}

export interface FollowUpRowDTO {
  id: string;
  fieldId: string;
  fieldName: string;
  cropType: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  operationId: string | null;
  dueDate: string;
  reason: string;
  status: "OPEN" | "DONE" | "DISMISSED";
  isDueOrOverdue: boolean;
  notifiedAt: string | null;
  customerNotifiedAt: string | null;
  notes: string | null;
}

export async function getSeasonSettings(): Promise<SeasonSettingsDTO> {
  const profile = await getOrCreateBusinessProfile();
  return {
    seasonStartDate: profile.seasonStartDate
      ? toDateOnlyString(profile.seasonStartDate)
      : null,
    seasonEndDate: profile.seasonEndDate
      ? toDateOnlyString(profile.seasonEndDate)
      : null,
    dailyMaxHours: profile.dailyMaxHours.toFixed(2),
    followUpCropTemplates: parseCropFollowUpTemplates(
      profile.followUpCropTemplates,
    ),
  };
}

export async function updateSeasonSettingsRecord(
  input: UpdateSeasonSettingsInput,
): Promise<{ previous: SeasonSettingsDTO; updated: SeasonSettingsDTO }> {
  const profile = await getOrCreateBusinessProfile();
  const previous = await getSeasonSettings();

  const updatedRow = await db.businessProfile.update({
    where: { id: profile.id },
    data: {
      seasonStartDate: input.seasonStartDate
        ? parseDateOnly(input.seasonStartDate)
        : null,
      seasonEndDate: input.seasonEndDate
        ? parseDateOnly(input.seasonEndDate)
        : null,
      dailyMaxHours: new Prisma.Decimal(input.dailyMaxHours),
      followUpCropTemplates: input.followUpCropTemplates,
    },
  });

  return {
    previous,
    updated: {
      seasonStartDate: updatedRow.seasonStartDate
        ? toDateOnlyString(updatedRow.seasonStartDate)
        : null,
      seasonEndDate: updatedRow.seasonEndDate
        ? toDateOnlyString(updatedRow.seasonEndDate)
        : null,
      dailyMaxHours: updatedRow.dailyMaxHours.toFixed(2),
      followUpCropTemplates: parseCropFollowUpTemplates(
        updatedRow.followUpCropTemplates,
      ),
    },
  };
}

export async function getSeasonSummary(
  todayStr: string = getIstanbulTodayString(),
): Promise<SeasonSummaryDTO> {
  const profile = await getOrCreateBusinessProfile();
  const currentYear = todayStr.slice(0, 4);
  const seasonStart = profile.seasonStartDate
    ? toDateOnlyString(profile.seasonStartDate)
    : `${currentYear}-01-01`;
  const seasonEnd = profile.seasonEndDate
    ? toDateOnlyString(profile.seasonEndDate)
    : `${currentYear}-12-31`;

  const where: Prisma.SprayingOperationWhereInput = {
    deletedAt: null,
    status: "COMPLETED",
    operationDate: {
      gte: parseDateOnly(seasonStart),
      lte: parseDateOnly(seasonEnd),
    },
  };

  const [agg, distinctCustomers] = await Promise.all([
    db.sprayingOperation.aggregate({
      where,
      _sum: { sprayedDecare: true },
      _count: { id: true },
    }),
    db.sprayingOperation.groupBy({
      by: ["customerId"],
      where,
    }),
  ]);

  return {
    seasonStart,
    seasonEnd,
    customerCount: distinctCustomers.length,
    totalDecare: agg._sum.sprayedDecare
      ? agg._sum.sprayedDecare.toFixed(2)
      : "0.00",
    operationCount: agg._count.id,
  };
}

export async function listFollowUps(params?: {
  status?: "OPEN" | "DONE" | "DISMISSED" | "ALL";
  limit?: number;
  todayStr?: string;
}): Promise<FollowUpRowDTO[]> {
  const todayStr = params?.todayStr ?? getIstanbulTodayString();
  const rows = await db.followUp.findMany({
    where:
      params?.status && params.status !== "ALL"
        ? { status: params.status }
        : undefined,
    orderBy: [{ status: "asc" }, { dueDate: "asc" }],
    take: Math.min(200, Math.max(1, params?.limit ?? 100)),
    include: {
      field: { select: { id: true, name: true, cropType: true } },
      customer: {
        select: { id: true, fullName: true, phone: true, email: true },
      },
    },
  });

  return rows.map((r) => {
    const dueStr = toDateOnlyString(r.dueDate);
    return {
      id: r.id,
      fieldId: r.fieldId,
      fieldName: r.field.name,
      cropType: r.field.cropType,
      customerId: r.customerId,
      customerName: r.customer.fullName,
      customerPhone: r.customer.phone,
      customerEmail: r.customer.email,
      operationId: r.operationId,
      dueDate: dueStr,
      reason: r.reason,
      status: r.status,
      isDueOrOverdue: r.status === "OPEN" && dueStr <= todayStr,
      notifiedAt: r.notifiedAt ? r.notifiedAt.toISOString() : null,
      customerNotifiedAt: r.customerNotifiedAt
        ? r.customerNotifiedAt.toISOString()
        : null,
      notes: r.notes,
    };
  });
}

export async function createFollowUpRecord(
  input: CreateFollowUpInput,
  actor: SessionUser,
): Promise<{ id: string; customerId: string }> {
  const field = await db.field.findFirst({
    where: { id: input.fieldId, deletedAt: null },
    select: { id: true, customerId: true },
  });
  if (!field) throw new AppError("NOT_FOUND", "Tarla kaydı bulunamadı.");

  const created = await db.followUp.create({
    data: {
      fieldId: field.id,
      customerId: field.customerId,
      operationId: input.operationId || null,
      dueDate: parseDateOnly(input.dueDate),
      reason: input.reason,
      status: "OPEN",
      notes: input.notes,
      createdById: actor.id,
    },
    select: { id: true, customerId: true },
  });

  return created;
}

export async function updateFollowUpStatusRecord(
  id: string,
  status: "OPEN" | "DONE" | "DISMISSED",
): Promise<{ id: string; previousStatus: string }> {
  const existing = await db.followUp.findUnique({
    where: { id },
    select: { id: true, status: true },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Takip kaydı bulunamadı.");

  await db.followUp.update({
    where: { id },
    data: { status },
  });
  return { id, previousStatus: existing.status };
}

export async function sendApprovedFollowUpMessage(params: {
  id: string;
  channel: NotificationChannelKey;
}): Promise<{
  id: string;
  channel: NotificationChannelKey;
  whatsappUrl: string | null;
  status: string;
}> {
  const followUp = await db.followUp.findUnique({
    where: { id: params.id },
    include: {
      customer: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          reminderOptOut: true,
        },
      },
      field: { select: { name: true, areaDecare: true } },
    },
  });
  if (!followUp) throw new AppError("NOT_FOUND", "Takip kaydı bulunamadı.");

  const profile = await getOrCreateBusinessProfile();
  const dueStr = toDateOnlyString(followUp.dueDate);
  const values = {
    Ad: followUp.customer.fullName,
    Tarih: formatDateTR(dueStr),
    Dönüm: followUp.field.areaDecare.toFixed(2),
    Firma: profile.companyName || "DROTAR",
    Telefon: profile.phone || "",
  };

  if (params.channel === "WHATSAPP_LINK") {
    const body = renderMessageTemplate(
      MESSAGE_TEMPLATE_META.FOLLOW_UP_SUGGESTION.defaultWhatsappBody,
      values,
      { smsSignature: profile.smsSignature },
    );
    const whatsappUrl = buildWhatsAppUrl(followUp.customer.phone, body);
    await db.followUp.update({
      where: { id: followUp.id },
      data: { customerNotifiedAt: new Date() },
    });
    return {
      id: followUp.id,
      channel: "WHATSAPP_LINK",
      whatsappUrl,
      status: "READY",
    };
  }

  if (followUp.customer.reminderOptOut) {
    throw new AppError(
      "CONFLICT",
      "Bu müşteri otomatik/hatırlatma mesajlarından çıkış yapmış.",
    );
  }

  const recipient =
    params.channel === "EMAIL"
      ? (followUp.customer.email ?? "")
      : followUp.customer.phone;
  if (!recipient.trim()) {
    throw new AppError(
      "VALIDATION",
      params.channel === "EMAIL"
        ? "Müşterinin kayıtlı e-posta adresi bulunmuyor."
        : "Müşterinin kayıtlı telefon numarası bulunmuyor.",
    );
  }

  const meta = MESSAGE_TEMPLATE_META.FOLLOW_UP_SUGGESTION;
  const rawBody =
    params.channel === "EMAIL" ? meta.defaultEmailBody : meta.defaultSmsBody;
  const message = renderMessageTemplate(rawBody, values, {
    smsSignature: params.channel === "SMS" ? profile.smsSignature : undefined,
  });
  const subject =
    params.channel === "EMAIL"
      ? renderMessageTemplate(meta.defaultSubject, values)
      : null;

  const result = await sendNotification({
    customerId: followUp.customer.id,
    channel: params.channel,
    template: "FOLLOW_UP_SUGGESTION",
    recipient,
    subject,
    message,
    dedupeKey: `followup:${followUp.id}:${params.channel}:${getIstanbulTodayString()}`,
  });

  if (result.status === "SENT") {
    await db.followUp.update({
      where: { id: followUp.id },
      data: { customerNotifiedAt: new Date() },
    });
  }

  return {
    id: followUp.id,
    channel: params.channel,
    whatsappUrl: null,
    status: result.status,
  };
}
