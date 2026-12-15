"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getIstanbulTodayString } from "@/lib/date";
import {
  listNotificationLogsSchema,
  markInAppReadSchema,
  notificationChannelSchema,
  retryNotificationSchema,
  sendManualReminderSchema,
  updateMessageTemplateSchema,
  updateReminderSettingsSchema,
} from "@/lib/validators/notifications";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  countUnreadInAppNotifications,
  listUserInAppNotifications,
  markAllInAppNotificationsRead,
  markInAppNotificationRead,
  type InAppNotificationDTO,
} from "@/server/services/in-app-notification.service";
import {
  updateMessageTemplate,
  updateReminderSettings,
  type MessageTemplateDTO,
  type ReminderSettingsDTO,
} from "@/server/services/notification-settings.service";
import {
  listNotificationLogs,
  type NotificationLogRowDTO,
} from "@/server/services/notification.service";
import {
  renderPaymentReminderForReceivable,
  retryFailedNotificationLog,
  sendManualPaymentReminder,
  type RenderedPaymentReminder,
} from "@/server/services/payment-reminder.service";

const updateMessageTemplateHandler = safeAction({
  schema: updateMessageTemplateSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const { before, after } = await updateMessageTemplate(input);
    setAudit({
      action: "MESSAGE_TEMPLATE_UPDATED",
      entity: "MessageTemplate",
      entityId: after.id,
      oldData: before
        ? {
            key: before.key,
            channel: before.channel,
            active: before.active,
            subject: before.subject,
            body: before.body,
          }
        : undefined,
      newData: {
        key: after.key,
        channel: after.channel,
        active: after.active,
        subject: after.subject,
        body: after.body,
      },
    });
    revalidatePath("/dashboard/settings/notifications");
    revalidatePath("/dashboard/payments");
    return after;
  },
});

export async function updateMessageTemplateAction(
  rawInput: unknown,
): Promise<ActionResult<MessageTemplateDTO>> {
  return updateMessageTemplateHandler(rawInput);
}

const updateReminderSettingsHandler = safeAction({
  schema: updateReminderSettingsSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const { before, after } = await updateReminderSettings(input);
    setAudit({
      action: "REMINDER_SETTINGS_UPDATED",
      entity: "ReminderSettings",
      entityId: after.id,
      oldData: before,
      newData: after,
    });
    revalidatePath("/dashboard/settings/notifications");
    return after;
  },
});

export async function updateReminderSettingsAction(
  rawInput: unknown,
): Promise<ActionResult<ReminderSettingsDTO>> {
  return updateReminderSettingsHandler(rawInput);
}

const previewPaymentReminderSchema = z.object({
  receivableId: z.string().cuid("Geçersiz alacak kimliği."),
  channel: notificationChannelSchema,
  templateKey: z.enum([
    "PAYMENT_DUE_SOON",
    "PAYMENT_DUE_TODAY",
    "PAYMENT_OVERDUE",
  ]),
});

const previewPaymentReminderHandler = safeAction({
  schema: previewPaymentReminderSchema,
  roles: ["ADMIN"],
  handler: async ({ input }) => {
    return renderPaymentReminderForReceivable({
      receivableId: input.receivableId,
      channel: input.channel,
      templateKey: input.templateKey,
      todayStr: getIstanbulTodayString(),
    });
  },
});

export async function previewPaymentReminderAction(
  rawInput: unknown,
): Promise<ActionResult<RenderedPaymentReminder>> {
  return previewPaymentReminderHandler(rawInput);
}

const sendManualReminderHandler = safeAction({
  schema: sendManualReminderSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await sendManualPaymentReminder({
      receivableId: input.receivableId,
      channel: input.channel,
      templateKey: input.templateKey,
      customMessage: input.customMessage,
      todayStr: getIstanbulTodayString(),
    });

    setAudit({
      action: "PAYMENT_REMINDER_SENT_MANUAL",
      entity: "NotificationLog",
      entityId: res.logId ?? input.receivableId,
      newData: {
        receivableId: input.receivableId,
        channel: input.channel,
        templateKey: input.templateKey,
        status: res.status,
      },
    });

    revalidatePath("/dashboard/payments");
    return res;
  },
});

export async function sendManualReminderAction(
  rawInput: unknown,
): Promise<
  ActionResult<{
    logId: string | null;
    status: "SENT" | "FAILED" | "SKIPPED" | "DUPLICATE";
    whatsappUrl?: string;
    error?: string;
  }>
> {
  return sendManualReminderHandler(rawInput);
}

const retryNotificationHandler = safeAction({
  schema: retryNotificationSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await retryFailedNotificationLog(input.logId);
    setAudit({
      action: "NOTIFICATION_RETRIED",
      entity: "NotificationLog",
      entityId: input.logId,
      newData: { status: res.status, attempts: res.attempts },
    });
    revalidatePath("/dashboard/payments");
    return res;
  },
});

export async function retryNotificationAction(
  rawInput: unknown,
): Promise<ActionResult<{ status: "SENT" | "FAILED"; attempts: number; error?: string }>> {
  return retryNotificationHandler(rawInput);
}

const listNotificationLogsHandler = safeAction({
  schema: listNotificationLogsSchema,
  roles: ["ADMIN"],
  handler: async ({ input }) => {
    return listNotificationLogs(input);
  },
});

export async function listNotificationLogsAction(
  rawInput: unknown,
): Promise<
  ActionResult<{
    items: NotificationLogRowDTO[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }>
> {
  return listNotificationLogsHandler(rawInput);
}

const emptySchema = z.object({});

const listMyInAppNotificationsHandler = safeAction({
  schema: emptySchema,
  roles: ["ADMIN", "OPERATOR", "CUSTOMER"],
  handler: async ({ user }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const [items, unreadCount] = await Promise.all([
      listUserInAppNotifications(user.id, 20),
      countUnreadInAppNotifications(user.id),
    ]);
    return { items, unreadCount };
  },
});

export async function listMyInAppNotificationsAction(): Promise<
  ActionResult<{ items: InAppNotificationDTO[]; unreadCount: number }>
> {
  return listMyInAppNotificationsHandler({});
}

const markInAppReadHandler = safeAction({
  schema: markInAppReadSchema,
  roles: ["ADMIN", "OPERATOR", "CUSTOMER"],
  handler: async ({ input, user }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    await markInAppNotificationRead(user.id, input.notificationId);
    const unreadCount = await countUnreadInAppNotifications(user.id);
    return { unreadCount };
  },
});

export async function markInAppNotificationReadAction(
  rawInput: unknown,
): Promise<ActionResult<{ unreadCount: number }>> {
  return markInAppReadHandler(rawInput);
}

const markAllInAppReadHandler = safeAction({
  schema: emptySchema,
  roles: ["ADMIN", "OPERATOR", "CUSTOMER"],
  handler: async ({ user }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const markedCount = await markAllInAppNotificationsRead(user.id);
    return { markedCount, unreadCount: 0 };
  },
});

export async function markAllInAppNotificationsReadAction(): Promise<
  ActionResult<{ markedCount: number; unreadCount: number }>
> {
  return markAllInAppReadHandler({});
}
