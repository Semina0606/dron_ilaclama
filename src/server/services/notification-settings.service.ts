import type {
  MessageTemplateKey,
  NotificationChannel,
} from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  MESSAGE_TEMPLATE_KEYS,
  MESSAGE_TEMPLATE_META,
  type MessageTemplateKeyType,
  type NotificationChannelKey,
} from "@/lib/notification-templates";
import type {
  UpdateMessageTemplateInput,
  UpdateReminderSettingsInput,
} from "@/lib/validators/notifications";

export interface MessageTemplateDTO {
  id: string;
  key: MessageTemplateKeyType;
  channel: NotificationChannelKey;
  subject: string | null;
  body: string;
  active: boolean;
  updatedAt: string;
}

export interface ReminderSettingsDTO {
  id: string;
  paymentDaysBefore: number;
  paymentOnDueDay: boolean;
  paymentDaysAfter: number;
  appointmentDaysBefore: number;
  smsEnabled: boolean;
  emailEnabled: boolean;
  quietHourStart: number;
  quietHourEnd: number;
  consecutiveFailureThreshold: number;
  minSmsBalanceWarning: number;
}

export async function getOrCreateReminderSettings(): Promise<ReminderSettingsDTO> {
  const row = await db.reminderSettings.upsert({
    where: { singletonKey: "default" },
    update: {},
    create: { singletonKey: "default" },
    select: {
      id: true,
      paymentDaysBefore: true,
      paymentOnDueDay: true,
      paymentDaysAfter: true,
      appointmentDaysBefore: true,
      smsEnabled: true,
      emailEnabled: true,
      quietHourStart: true,
      quietHourEnd: true,
      consecutiveFailureThreshold: true,
      minSmsBalanceWarning: true,
    },
  });
  return row;
}

export async function updateReminderSettings(
  input: UpdateReminderSettingsInput,
): Promise<{ before: ReminderSettingsDTO; after: ReminderSettingsDTO }> {
  const before = await getOrCreateReminderSettings();
  const after = await db.reminderSettings.update({
    where: { singletonKey: "default" },
    data: {
      paymentDaysBefore: input.paymentDaysBefore,
      paymentOnDueDay: input.paymentOnDueDay,
      paymentDaysAfter: input.paymentDaysAfter,
      appointmentDaysBefore: input.appointmentDaysBefore,
      smsEnabled: input.smsEnabled,
      emailEnabled: input.emailEnabled,
      quietHourStart: input.quietHourStart,
      quietHourEnd: input.quietHourEnd,
      consecutiveFailureThreshold: input.consecutiveFailureThreshold,
      minSmsBalanceWarning: input.minSmsBalanceWarning,
    },
    select: {
      id: true,
      paymentDaysBefore: true,
      paymentOnDueDay: true,
      paymentDaysAfter: true,
      appointmentDaysBefore: true,
      smsEnabled: true,
      emailEnabled: true,
      quietHourStart: true,
      quietHourEnd: true,
      consecutiveFailureThreshold: true,
      minSmsBalanceWarning: true,
    },
  });
  return { before, after };
}

export async function ensureDefaultMessageTemplates(): Promise<void> {
  const existing = await db.messageTemplate.findMany({
    select: { key: true, channel: true },
  });
  const existingSet = new Set(existing.map((e) => `${e.key}:${e.channel}`));
  const channels: NotificationChannel[] = ["SMS", "EMAIL", "WHATSAPP_LINK"];

  const toCreate: Array<{
    key: MessageTemplateKey;
    channel: NotificationChannel;
    subject: string | null;
    body: string;
    active: boolean;
  }> = [];

  for (const key of MESSAGE_TEMPLATE_KEYS) {
    const meta = MESSAGE_TEMPLATE_META[key];
    for (const channel of channels) {
      if (existingSet.has(`${key}:${channel}`)) continue;
      toCreate.push({
        key: key as MessageTemplateKey,
        channel,
        subject: channel === "EMAIL" ? meta.defaultSubject : null,
        body:
          channel === "SMS"
            ? meta.defaultSmsBody
            : channel === "EMAIL"
              ? meta.defaultEmailBody
              : meta.defaultWhatsappBody,
        active: true,
      });
    }
  }

  if (toCreate.length > 0) {
    await db.messageTemplate.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
  }
}

export async function listMessageTemplates(): Promise<MessageTemplateDTO[]> {
  await ensureDefaultMessageTemplates();
  const rows = await db.messageTemplate.findMany({
    orderBy: [{ key: "asc" }, { channel: "asc" }],
    select: {
      id: true,
      key: true,
      channel: true,
      subject: true,
      body: true,
      active: true,
      updatedAt: true,
    },
  });

  return rows.map((r) => ({
    id: r.id,
    key: r.key as MessageTemplateKeyType,
    channel: r.channel as NotificationChannelKey,
    subject: r.subject,
    body: r.body,
    active: r.active,
    updatedAt: r.updatedAt.toISOString(),
  }));
}

export async function getMessageTemplate(
  key: MessageTemplateKeyType,
  channel: NotificationChannelKey,
): Promise<{ subject: string | null; body: string; active: boolean }> {
  const existing = await db.messageTemplate.findUnique({
    where: {
      key_channel: {
        key: key as MessageTemplateKey,
        channel: channel as NotificationChannel,
      },
    },
    select: { subject: true, body: true, active: true },
  });

  if (existing) return existing;

  const meta = MESSAGE_TEMPLATE_META[key];
  return {
    subject: channel === "EMAIL" ? meta.defaultSubject : null,
    body:
      channel === "SMS"
        ? meta.defaultSmsBody
        : channel === "EMAIL"
          ? meta.defaultEmailBody
          : meta.defaultWhatsappBody,
    active: true,
  };
}

export async function updateMessageTemplate(
  input: UpdateMessageTemplateInput,
): Promise<{ before: MessageTemplateDTO | null; after: MessageTemplateDTO }> {
  const existing = await db.messageTemplate.findUnique({
    where: {
      key_channel: {
        key: input.key as MessageTemplateKey,
        channel: input.channel as NotificationChannel,
      },
    },
    select: {
      id: true,
      key: true,
      channel: true,
      subject: true,
      body: true,
      active: true,
      updatedAt: true,
    },
  });

  const saved = await db.messageTemplate.upsert({
    where: {
      key_channel: {
        key: input.key as MessageTemplateKey,
        channel: input.channel as NotificationChannel,
      },
    },
    update: {
      subject: input.channel === "EMAIL" ? (input.subject ?? null) : null,
      body: input.body,
      active: input.active,
    },
    create: {
      key: input.key as MessageTemplateKey,
      channel: input.channel as NotificationChannel,
      subject: input.channel === "EMAIL" ? (input.subject ?? null) : null,
      body: input.body,
      active: input.active,
    },
    select: {
      id: true,
      key: true,
      channel: true,
      subject: true,
      body: true,
      active: true,
      updatedAt: true,
    },
  });

  const toDto = (r: typeof saved): MessageTemplateDTO => ({
    id: r.id,
    key: r.key as MessageTemplateKeyType,
    channel: r.channel as NotificationChannelKey,
    subject: r.subject,
    body: r.body,
    active: r.active,
    updatedAt: r.updatedAt.toISOString(),
  });

  return {
    before: existing ? toDto(existing) : null,
    after: toDto(saved),
  };
}
