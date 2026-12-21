import { z } from "zod";
import {
  findUnknownTemplateVariables,
  MESSAGE_TEMPLATE_KEYS,
} from "@/lib/notification-templates";

export const notificationChannelSchema = z.enum([
  "SMS",
  "EMAIL",
  "WHATSAPP_LINK",
]);

export const messageTemplateKeySchema = z.enum(
  MESSAGE_TEMPLATE_KEYS as [
    (typeof MESSAGE_TEMPLATE_KEYS)[number],
    ...(typeof MESSAGE_TEMPLATE_KEYS)[number][],
  ],
);

export const updateMessageTemplateSchema = z
  .object({
    key: messageTemplateKeySchema,
    channel: notificationChannelSchema,
    subject: z
      .string()
      .trim()
      .max(160, "Konu en fazla 160 karakter olabilir.")
      .optional()
      .nullable(),
    body: z
      .string()
      .trim()
      .min(5, "Mesaj metni en az 5 karakter olmalıdır.")
      .max(1500, "Mesaj metni en fazla 1500 karakter olabilir."),
    active: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const unknownInBody = findUnknownTemplateVariables(data.body);
    if (unknownInBody.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: `İzin verilmeyen şablon değişkeni: ${unknownInBody.map((v) => `{${v}}`).join(", ")}`,
      });
    }
    if (data.subject) {
      const unknownInSubject = findUnknownTemplateVariables(data.subject);
      if (unknownInSubject.length > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["subject"],
          message: `Konu alanında izin verilmeyen değişken: ${unknownInSubject.map((v) => `{${v}}`).join(", ")}`,
        });
      }
    }
  });

export const updateReminderSettingsSchema = z
  .object({
    paymentDaysBefore: z.coerce
      .number()
      .int()
      .min(0, "0 veya daha büyük olmalıdır.")
      .max(30, "En fazla 30 gün olabilir."),
    paymentOnDueDay: z.boolean(),
    paymentDaysAfter: z.coerce
      .number()
      .int()
      .min(0, "0 veya daha büyük olmalıdır.")
      .max(60, "En fazla 60 gün olabilir."),
    appointmentDaysBefore: z.coerce
      .number()
      .int()
      .min(0, "0 veya daha büyük olmalıdır.")
      .max(14, "En fazla 14 gün olabilir."),
    smsEnabled: z.boolean(),
    emailEnabled: z.boolean(),
    quietHourStart: z.coerce.number().int().min(6).max(22),
    quietHourEnd: z.coerce.number().int().min(7).max(23),
    consecutiveFailureThreshold: z.coerce.number().int().min(1).max(20),
    minSmsBalanceWarning: z.coerce.number().int().min(0).max(100000),
  })
  .superRefine((data, ctx) => {
    if (data.quietHourEnd <= data.quietHourStart) {
      ctx.addIssue({
        code: "custom",
        path: ["quietHourEnd"],
        message: "Bitiş saati başlangıç saatinden büyük olmalıdır.",
      });
    }
  });

export const sendManualReminderSchema = z.object({
  receivableId: z.string().cuid("Geçersiz alacak kimliği."),
  channel: notificationChannelSchema,
  templateKey: z.enum([
    "PAYMENT_DUE_SOON",
    "PAYMENT_DUE_TODAY",
    "PAYMENT_OVERDUE",
  ]),
  customMessage: z
    .string()
    .trim()
    .min(5, "Mesaj en az 5 karakter olmalıdır.")
    .max(1500, "Mesaj en fazla 1500 karakter olabilir.")
    .optional(),
});

export const retryNotificationSchema = z.object({
  logId: z.string().cuid("Geçersiz bildirim kaydı."),
});

export const markInAppReadSchema = z.object({
  notificationId: z.string().cuid("Geçersiz bildirim kimliği."),
});

export const listNotificationLogsSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(5).max(50).default(20),
  status: z.enum(["ALL", "SENT", "FAILED", "SKIPPED"]).default("ALL"),
  channel: z.enum(["ALL", "SMS", "EMAIL", "WHATSAPP_LINK"]).default("ALL"),
});

export type UpdateMessageTemplateInput = z.infer<
  typeof updateMessageTemplateSchema
>;
export type UpdateReminderSettingsInput = z.infer<
  typeof updateReminderSettingsSchema
>;
export type SendManualReminderInput = z.infer<typeof sendManualReminderSchema>;
