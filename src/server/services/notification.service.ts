import { Prisma } from "@/generated/prisma/client";
import type {
  MessageTemplateKey,
  NotificationChannel,
  NotificationStatus,
} from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getIstanbulTodayString } from "@/lib/date";
import {
  maskRecipient,
  type MessageTemplateKeyType,
  type NotificationChannelKey,
} from "@/lib/notification-templates";
import { notifyStaffInApp } from "@/server/services/in-app-notification.service";
import { logger } from "@/server/services/logger";
import {
  getEmailProvider,
  getSmsProvider,
} from "@/server/services/notification-providers";
import { getOrCreateReminderSettings } from "@/server/services/notification-settings.service";

const MAX_ATTEMPTS = 3;

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface SendNotificationParams {
  customerId?: string | null;
  receivableId?: string | null;
  appointmentId?: string | null;
  channel: NotificationChannelKey;
  template: MessageTemplateKeyType;
  recipient: string;
  subject?: string | null;
  message: string;
  dedupeKey: string;
  sleepFn?: (ms: number) => Promise<void>;
}

export interface SendNotificationResult {
  logId: string | null;
  status: "SENT" | "FAILED" | "SKIPPED" | "DUPLICATE";
  attempts: number;
  providerRef?: string;
  error?: string;
}

export async function sendWithExponentialBackoff<T>(
  fn: () => Promise<T>,
  options?: { maxAttempts?: number; baseDelayMs?: number; sleepFn?: (ms: number) => Promise<void> },
): Promise<{ ok: true; value: T; attempts: number } | { ok: false; error: string; attempts: number }> {
  const maxAttempts = options?.maxAttempts ?? MAX_ATTEMPTS;
  const baseDelayMs = options?.baseDelayMs ?? 250;
  const sleepFn = options?.sleepFn ?? defaultSleep;

  let lastError = "Bilinmeyen gönderim hatası.";
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const value = await fn();
      return { ok: true, value, attempts: attempt };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < maxAttempts) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        await sleepFn(delayMs);
      }
    }
  }
  return { ok: false, error: lastError, attempts: maxAttempts };
}

async function checkConsecutiveSmsFailureAlert(): Promise<void> {
  const settings = await getOrCreateReminderSettings();
  const threshold = settings.consecutiveFailureThreshold;
  if (threshold <= 0) return;

  const recent = await db.notificationLog.findMany({
    where: { channel: "SMS", status: { in: ["SENT", "FAILED"] } },
    orderBy: { createdAt: "desc" },
    take: threshold,
    select: { status: true },
  });

  if (recent.length >= threshold && recent.every((r) => r.status === "FAILED")) {
    const todayStr = getIstanbulTodayString();
    await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "SMS_ERROR",
      title: `Art arda ${threshold} SMS gönderimi başarısız oldu`,
      body: "SMS sağlayıcı bağlantısını, başlık onayını veya kredinizi kontrol edin.",
      href: "/dashboard/payments?tab=history",
      dedupeKeyBase: `sms_consecutive_fail:${todayStr}`,
    });
  }
}

export async function checkSmsBalanceAndAlert(): Promise<{
  checked: boolean;
  balance: number | null;
  alerted: boolean;
}> {
  const provider = getSmsProvider();
  if (!provider.checkBalance) {
    return { checked: false, balance: null, alerted: false };
  }
  const balance = await provider.checkBalance();
  if (balance === null) {
    return { checked: true, balance: null, alerted: false };
  }

  const settings = await getOrCreateReminderSettings();
  if (settings.minSmsBalanceWarning > 0 && balance <= settings.minSmsBalanceWarning) {
    const todayStr = getIstanbulTodayString();
    await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "SMS_ERROR",
      title: `SMS bakiyesi düşük (${balance} kredi kaldı)`,
      body: `Uyarı eşiği (${settings.minSmsBalanceWarning}) altına düşüldü. Otomatik hatırlatmalar aksayabilir.`,
      href: "/dashboard/settings/notifications",
      dedupeKeyBase: `sms_low_balance:${todayStr}`,
    });
    return { checked: true, balance, alerted: true };
  }
  return { checked: true, balance, alerted: false };
}

export async function recordSkippedNotification(params: {
  customerId?: string | null;
  receivableId?: string | null;
  appointmentId?: string | null;
  channel: NotificationChannelKey;
  template: MessageTemplateKeyType;
  recipientMasked: string;
  reason: string;
  dedupeKey: string;
}): Promise<{ recorded: boolean }> {
  try {
    await db.notificationLog.create({
      data: {
        customerId: params.customerId ?? null,
        receivableId: params.receivableId ?? null,
        appointmentId: params.appointmentId ?? null,
        channel: params.channel as NotificationChannel,
        template: params.template as MessageTemplateKey,
        recipientMasked: params.recipientMasked,
        messagePreview: "",
        status: "SKIPPED",
        attempts: 0,
        error: params.reason.slice(0, 300),
        dedupeKey: params.dedupeKey,
      },
    });
    return { recorded: true };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { recorded: false };
    }
    throw err;
  }
}

export async function sendNotification(
  params: SendNotificationParams,
): Promise<SendNotificationResult> {
  const recipientMasked = maskRecipient(params.channel, params.recipient);
  const preview = params.message.slice(0, 1000);

  // 1) DB seviyesinde dedupeKey rezervasyonu (mükerrer mesajı atomik engeller)
  let logId: string;
  try {
    const created = await db.notificationLog.create({
      data: {
        customerId: params.customerId ?? null,
        receivableId: params.receivableId ?? null,
        appointmentId: params.appointmentId ?? null,
        channel: params.channel as NotificationChannel,
        template: params.template as MessageTemplateKey,
        recipientMasked,
        messagePreview: preview,
        status: params.channel === "WHATSAPP_LINK" ? "SENT" : "SKIPPED",
        attempts: params.channel === "WHATSAPP_LINK" ? 1 : 0,
        sentAt: params.channel === "WHATSAPP_LINK" ? new Date() : null,
        dedupeKey: params.dedupeKey,
      },
      select: { id: true },
    });
    logId = created.id;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { logId: null, status: "DUPLICATE", attempts: 0 };
    }
    throw err;
  }

  if (params.channel === "WHATSAPP_LINK") {
    return { logId, status: "SENT", attempts: 1, providerRef: "whatsapp-link" };
  }

  // 2) Ustel geri cekilme ile maks. 3 deneme
  const attemptRes = await sendWithExponentialBackoff(
    async () => {
      if (params.channel === "SMS") {
        return getSmsProvider().sendSms({
          to: params.recipient,
          message: params.message,
        });
      }
      return getEmailProvider().sendEmail({
        to: params.recipient,
        subject: params.subject?.trim() || "DROTAR Bilgilendirme",
        text: params.message,
      });
    },
    { sleepFn: params.sleepFn },
  );

  if (attemptRes.ok) {
    await db.notificationLog.update({
      where: { id: logId },
      data: {
        status: "SENT",
        providerRef: attemptRes.value.providerRef,
        attempts: attemptRes.attempts,
        error: null,
        sentAt: new Date(),
      },
    });
    return {
      logId,
      status: "SENT",
      attempts: attemptRes.attempts,
      providerRef: attemptRes.value.providerRef,
    };
  }

  logger.error(
    {
      logId,
      channel: params.channel,
      template: params.template,
      attempts: attemptRes.attempts,
      errMessage: attemptRes.error,
    },
    "Bildirim gönderimi tüm denemelerde başarısız oldu.",
  );

  await db.notificationLog.update({
    where: { id: logId },
    data: {
      status: "FAILED",
      attempts: attemptRes.attempts,
      error: attemptRes.error.slice(0, 400),
    },
  });

  if (params.channel === "SMS") {
    await checkConsecutiveSmsFailureAlert().catch(() => undefined);
  }

  return {
    logId,
    status: "FAILED",
    attempts: attemptRes.attempts,
    error: attemptRes.error,
  };
}

export interface NotificationLogRowDTO {
  id: string;
  customerId: string | null;
  customerName: string | null;
  receivableId: string | null;
  appointmentId: string | null;
  channel: NotificationChannelKey;
  template: MessageTemplateKeyType;
  recipientMasked: string;
  messagePreview: string;
  status: NotificationStatus;
  providerRef: string | null;
  deliveryStatus: string | null;
  attempts: number;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
}

export async function listNotificationLogs(params?: {
  page?: number;
  pageSize?: number;
  status?: "ALL" | "SENT" | "FAILED" | "SKIPPED";
  channel?: "ALL" | "SMS" | "EMAIL" | "WHATSAPP_LINK";
}): Promise<{
  items: NotificationLogRowDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const pageSize = Math.min(50, Math.max(5, params?.pageSize ?? 20));
  const page = Math.max(1, params?.page ?? 1);
  const where: Prisma.NotificationLogWhereInput = {};
  if (params?.status && params.status !== "ALL") {
    where.status = params.status;
  }
  if (params?.channel && params.channel !== "ALL") {
    where.channel = params.channel;
  }

  const [total, rows] = await Promise.all([
    db.notificationLog.count({ where }),
    db.notificationLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        customerId: true,
        customer: { select: { fullName: true } },
        receivableId: true,
        appointmentId: true,
        channel: true,
        template: true,
        recipientMasked: true,
        messagePreview: true,
        status: true,
        providerRef: true,
        deliveryStatus: true,
        attempts: true,
        error: true,
        sentAt: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    items: rows.map((r) => ({
      id: r.id,
      customerId: r.customerId,
      customerName: r.customer?.fullName ?? null,
      receivableId: r.receivableId,
      appointmentId: r.appointmentId,
      channel: r.channel as NotificationChannelKey,
      template: r.template as MessageTemplateKeyType,
      recipientMasked: r.recipientMasked,
      messagePreview: r.messagePreview,
      status: r.status,
      providerRef: r.providerRef,
      deliveryStatus: r.deliveryStatus,
      attempts: r.attempts,
      error: r.error,
      sentAt: r.sentAt ? r.sentAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
