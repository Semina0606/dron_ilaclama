import crypto from "node:crypto";
import { db } from "@/lib/db";
import { formatDateTR, formatDecareTR, toDateOnlyString } from "@/lib/date";
import { deriveReceivableInfo, toMoney } from "@/lib/finance-math";
import { formatMoneyTR, formatPhoneTR } from "@/lib/format";
import {
  buildWhatsAppUrl,
  MESSAGE_TEMPLATE_META,
  renderMessageTemplate,
  type MessageTemplateKeyType,
  type NotificationChannelKey,
  type TemplateVariableValues,
} from "@/lib/notification-templates";
import { AppError } from "@/server/action";
import { getMessageTemplate } from "@/server/services/notification-settings.service";
import {
  sendNotification,
  sendWithExponentialBackoff,
} from "@/server/services/notification.service";
import {
  getEmailProvider,
  getSmsProvider,
} from "@/server/services/notification-providers";

export interface RenderedPaymentReminder {
  receivableId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  reminderOptOut: boolean;
  subject: string | null;
  message: string;
  whatsappUrl: string;
}

export async function getBusinessNotificationContext(): Promise<{
  companyName: string;
  phone: string;
  iban: string;
  smsSignature: string;
}> {
  const profile = await db.businessProfile.findUnique({
    where: { singletonKey: "default" },
    select: {
      companyName: true,
      phone: true,
      iban: true,
      smsSignature: true,
    },
  });
  return {
    companyName: profile?.companyName?.trim() || "DROTAR",
    phone: profile?.phone ? formatPhoneTR(profile.phone) : "",
    iban: profile?.iban?.trim() || "",
    smsSignature: profile?.smsSignature?.trim() || "",
  };
}

export async function renderPaymentReminderForReceivable(params: {
  receivableId: string;
  channel: NotificationChannelKey;
  templateKey: "PAYMENT_DUE_SOON" | "PAYMENT_DUE_TODAY" | "PAYMENT_OVERDUE";
  todayStr: string;
}): Promise<RenderedPaymentReminder> {
  const [receivable, allocSum, template, biz] = await Promise.all([
    db.receivable.findFirst({
      where: { id: params.receivableId, deletedAt: null },
      select: {
        id: true,
        customerId: true,
        totalAmount: true,
        dueType: true,
        dueDate: true,
        createdAt: true,
        customer: {
          select: {
            fullName: true,
            phone: true,
            email: true,
            reminderOptOut: true,
          },
        },
        operation: {
          select: {
            operationDate: true,
            sprayedDecare: true,
          },
        },
      },
    }),
    db.allocation.aggregate({
      where: { receivableId: params.receivableId, reversedAt: null },
      _sum: { amount: true },
    }),
    getMessageTemplate(params.templateKey, params.channel),
    getBusinessNotificationContext(),
  ]);

  if (!receivable) {
    throw new AppError("NOT_FOUND", "Alacak kaydı bulunamadı.");
  }

  const paid = toMoney(allocSum._sum.amount?.toString() ?? "0");
  const dueDateStr = receivable.dueDate ? toDateOnlyString(receivable.dueDate) : null;
  const derived = deriveReceivableInfo({
    totalAmount: receivable.totalAmount.toString(),
    paidAmount: paid,
    dueType: receivable.dueType,
    dueDate: dueDateStr,
    todayStr: params.todayStr,
  });

  const vars: TemplateVariableValues = {
    Ad: receivable.customer.fullName,
    Tarih: formatDateTR(receivable.operation?.operationDate ?? receivable.createdAt),
    Dönüm: receivable.operation
      ? formatDecareTR(receivable.operation.sprayedDecare.toString())
      : "—",
    KalanTutar: formatMoneyTR(derived.remainingAmount),
    Vade: dueDateStr ? formatDateTR(dueDateStr) : "Hasatta",
    Firma: biz.companyName,
    Telefon: biz.phone,
  };

  const isPayment = MESSAGE_TEMPLATE_META[params.templateKey].isPaymentTemplate;
  const message = renderMessageTemplate(template.body, vars, {
    paymentIban: biz.iban,
    smsSignature: params.channel === "SMS" ? biz.smsSignature : undefined,
    includePaymentInfo: isPayment,
  });

  const subject =
    params.channel === "EMAIL" && template.subject
      ? renderMessageTemplate(template.subject, vars)
      : null;

  return {
    receivableId: receivable.id,
    customerId: receivable.customerId,
    customerName: receivable.customer.fullName,
    customerPhone: receivable.customer.phone,
    customerEmail: receivable.customer.email,
    reminderOptOut: receivable.customer.reminderOptOut,
    subject,
    message,
    whatsappUrl: buildWhatsAppUrl(receivable.customer.phone, message),
  };
}

export async function sendManualPaymentReminder(params: {
  receivableId: string;
  channel: NotificationChannelKey;
  templateKey: "PAYMENT_DUE_SOON" | "PAYMENT_DUE_TODAY" | "PAYMENT_OVERDUE";
  customMessage?: string;
  todayStr: string;
}): Promise<{
  logId: string | null;
  status: "SENT" | "FAILED" | "SKIPPED" | "DUPLICATE";
  whatsappUrl?: string;
  error?: string;
}> {
  const rendered = await renderPaymentReminderForReceivable({
    receivableId: params.receivableId,
    channel: params.channel,
    templateKey: params.templateKey,
    todayStr: params.todayStr,
  });

  const finalMessage = params.customMessage?.trim() || rendered.message;
  const recipient =
    params.channel === "EMAIL"
      ? rendered.customerEmail?.trim() ?? ""
      : rendered.customerPhone.trim();

  if (!recipient) {
    throw new AppError(
      "VALIDATION",
      params.channel === "EMAIL"
        ? "Bu müşterinin kayıtlı e-posta adresi bulunmuyor."
        : "Bu müşterinin kayıtlı telefon numarası bulunmuyor.",
    );
  }

  const dedupeKey = `manual:${params.channel.toLowerCase()}:${params.receivableId}:${crypto.randomUUID()}`;
  const result = await sendNotification({
    customerId: rendered.customerId,
    receivableId: rendered.receivableId,
    channel: params.channel,
    template: params.templateKey,
    recipient,
    subject: rendered.subject,
    message: finalMessage,
    dedupeKey,
  });

  return {
    logId: result.logId,
    status: result.status,
    whatsappUrl:
      params.channel === "WHATSAPP_LINK"
        ? buildWhatsAppUrl(rendered.customerPhone, finalMessage)
        : undefined,
    error: result.error,
  };
}

export async function retryFailedNotificationLog(logId: string): Promise<{
  status: "SENT" | "FAILED";
  attempts: number;
  error?: string;
}> {
  const log = await db.notificationLog.findUnique({
    where: { id: logId },
    select: {
      id: true,
      channel: true,
      template: true,
      status: true,
      messagePreview: true,
      attempts: true,
      customer: { select: { phone: true, email: true } },
    },
  });

  if (!log) {
    throw new AppError("NOT_FOUND", "Bildirim kaydı bulunamadı.");
  }
  if (log.status !== "FAILED") {
    throw new AppError(
      "VALIDATION",
      "Yalnızca başarısız olan bildirimler tekrar denenebilir.",
    );
  }
  if (log.channel === "WHATSAPP_LINK") {
    throw new AppError(
      "VALIDATION",
      "WhatsApp bağlantıları yeniden gönderilemez.",
    );
  }

  const recipient =
    log.channel === "EMAIL" ? log.customer?.email?.trim() : log.customer?.phone?.trim();
  if (!recipient) {
    throw new AppError(
      "VALIDATION",
      "Müşteri iletişim bilgisi bulunamadığı için tekrar gönderilemedi.",
    );
  }

  const meta = MESSAGE_TEMPLATE_META[log.template as MessageTemplateKeyType];
  const attemptRes = await sendWithExponentialBackoff(async () => {
    if (log.channel === "SMS") {
      return getSmsProvider().sendSms({
        to: recipient,
        message: log.messagePreview,
      });
    }
    return getEmailProvider().sendEmail({
      to: recipient,
      subject: `DROTAR — ${meta.label}`,
      text: log.messagePreview,
    });
  });

  const totalAttempts = log.attempts + attemptRes.attempts;

  if (attemptRes.ok) {
    await db.notificationLog.update({
      where: { id: log.id },
      data: {
        status: "SENT",
        providerRef: attemptRes.value.providerRef,
        attempts: totalAttempts,
        error: null,
        sentAt: new Date(),
      },
    });
    return { status: "SENT", attempts: totalAttempts };
  }

  await db.notificationLog.update({
    where: { id: log.id },
    data: {
      status: "FAILED",
      attempts: totalAttempts,
      error: attemptRes.error.slice(0, 400),
    },
  });
  return { status: "FAILED", attempts: totalAttempts, error: attemptRes.error };
}

export async function getLastReminderByReceivableIds(
  receivableIds: readonly string[],
): Promise<Map<string, { sentAt: string; channel: NotificationChannelKey }>> {
  if (receivableIds.length === 0) return new Map();

  const rows = await db.notificationLog.findMany({
    where: {
      receivableId: { in: [...receivableIds] },
      status: "SENT",
    },
    orderBy: { createdAt: "desc" },
    select: {
      receivableId: true,
      channel: true,
      sentAt: true,
      createdAt: true,
    },
  });

  const map = new Map<string, { sentAt: string; channel: NotificationChannelKey }>();
  for (const row of rows) {
    if (!row.receivableId || map.has(row.receivableId)) continue;
    map.set(row.receivableId, {
      sentAt: (row.sentAt ?? row.createdAt).toISOString(),
      channel: row.channel as NotificationChannelKey,
    });
  }
  return map;
}
