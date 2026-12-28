import { db } from "@/lib/db";
import {
  formatDateTR,
  formatDecareTR,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import { deriveReceivableInfo, diffDaysDateOnly, toMoney } from "@/lib/finance-math";
import { formatMoneyTR } from "@/lib/format";
import {
  buildNotificationDedupeKey,
  isWithinAllowedSendHours,
  matchPaymentReminderTemplate,
  renderMessageTemplate,
  type TemplateVariableValues,
} from "@/lib/notification-templates";
import { notifyStaffInApp } from "@/server/services/in-app-notification.service";
import {
  getMessageTemplate,
  getOrCreateReminderSettings,
} from "@/server/services/notification-settings.service";
import {
  checkSmsBalanceAndAlert,
  sendNotification,
} from "@/server/services/notification.service";
import { getBusinessNotificationContext } from "@/server/services/payment-reminder.service";

export interface PaymentRemindersJobResult {
  date: string;
  skippedQuietHours: boolean;
  evaluated: number;
  sent: number;
  failed: number;
  duplicates: number;
  optOutSkipped: number;
  overdueInAppCreated: number;
  checkDueInAppCreated: number;
  smsBalanceAlerted: boolean;
}

export async function runPaymentRemindersJob(params: {
  todayStr: string;
  now?: Date;
}): Promise<PaymentRemindersJobResult> {
  const now = params.now ?? new Date();
  const [settings, biz] = await Promise.all([
    getOrCreateReminderSettings(),
    getBusinessNotificationContext(),
  ]);

  const result: PaymentRemindersJobResult = {
    date: params.todayStr,
    skippedQuietHours: false,
    evaluated: 0,
    sent: 0,
    failed: 0,
    duplicates: 0,
    optOutSkipped: 0,
    overdueInAppCreated: 0,
    checkDueInAppCreated: 0,
    smsBalanceAlerted: false,
  };

  // Geciken odeme ve yaklasan cek vadesi icin admin uygulama ici bildirimleri (sessiz saatten bagimsiz)
  const receivables = await db.receivable.findMany({
    where: { deletedAt: null },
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
    take: 500,
  });

  const allocSums =
    receivables.length > 0
      ? await db.allocation.groupBy({
          by: ["receivableId"],
          where: {
            receivableId: { in: receivables.map((r) => r.id) },
            reversedAt: null,
          },
          _sum: { amount: true },
        })
      : [];
  const paidMap = new Map<string, string>(
    allocSums.map((a) => [
      a.receivableId,
      toMoney(a._sum.amount?.toString() ?? "0").toFixed(2),
    ]),
  );

  const allowedHours = isWithinAllowedSendHours(
    now,
    settings.quietHourStart,
    settings.quietHourEnd,
  );
  if (!allowedHours) {
    result.skippedQuietHours = true;
  }

  for (const rec of receivables) {
    const dueDateStr = rec.dueDate ? toDateOnlyString(rec.dueDate) : null;
    const derived = deriveReceivableInfo({
      totalAmount: rec.totalAmount.toString(),
      paidAmount: paidMap.get(rec.id) ?? "0",
      dueType: rec.dueType,
      dueDate: dueDateStr,
      todayStr: params.todayStr,
    });

    if (derived.status === "PAID") continue;

    if (derived.status === "OVERDUE" && derived.overdueDays > 0) {
      const created = await notifyStaffInApp({
        roles: ["ADMIN"],
        type: "PAYMENT_OVERDUE",
        title: `Gecikmiş ödeme: ${rec.customer.fullName}`,
        body: `${formatMoneyTR(derived.remainingAmount)} tutarındaki alacak ${derived.overdueDays} gündür gecikmede.`,
        href: "/dashboard/payments?status=OVERDUE",
        dedupeKeyBase: `overdue_rec:${rec.id}:${params.todayStr}`,
      });
      if (created > 0) result.overdueInAppCreated += 1;
    }

    if (!allowedHours) continue;

    const templateKey = matchPaymentReminderTemplate({
      dueType: rec.dueType,
      dueDate: dueDateStr,
      remainingAmount: derived.remainingAmount,
      todayStr: params.todayStr,
      rules: {
        paymentDaysBefore: settings.paymentDaysBefore,
        paymentOnDueDay: settings.paymentOnDueDay,
        paymentDaysAfter: settings.paymentDaysAfter,
      },
    });
    if (!templateKey) continue;

    result.evaluated += 1;

    if (rec.customer.reminderOptOut) {
      result.optOutSkipped += 1;
      continue;
    }

    const vars: TemplateVariableValues = {
      Ad: rec.customer.fullName,
      Tarih: formatDateTR(rec.operation?.operationDate ?? rec.createdAt),
      Dönüm: rec.operation
        ? formatDecareTR(rec.operation.sprayedDecare.toString())
        : "—",
      KalanTutar: formatMoneyTR(derived.remainingAmount),
      Vade: dueDateStr ? formatDateTR(dueDateStr) : "Hasatta",
      Firma: biz.companyName,
      Telefon: biz.phone,
    };

    const channelsToRun: Array<"SMS" | "EMAIL"> = [];
    if (settings.smsEnabled && rec.customer.phone) channelsToRun.push("SMS");
    if (settings.emailEnabled && rec.customer.email) channelsToRun.push("EMAIL");

    for (const channel of channelsToRun) {
      const tpl = await getMessageTemplate(templateKey, channel);
      if (!tpl.active) continue;

      const message = renderMessageTemplate(tpl.body, vars, {
        paymentIban: biz.iban,
        smsSignature: channel === "SMS" ? biz.smsSignature : undefined,
        includePaymentInfo: true,
      });
      const subject =
        channel === "EMAIL" && tpl.subject
          ? renderMessageTemplate(tpl.subject, vars)
          : null;

      const recipient =
        channel === "SMS" ? rec.customer.phone : (rec.customer.email ?? "");
      const dedupeKey = buildNotificationDedupeKey(
        `${templateKey.toLowerCase()}_${channel.toLowerCase()}`,
        rec.id,
        params.todayStr,
      );

      const sendRes = await sendNotification({
        customerId: rec.customerId,
        receivableId: rec.id,
        channel,
        template: templateKey,
        recipient,
        subject,
        message,
        dedupeKey,
      });

      if (sendRes.status === "SENT") result.sent += 1;
      else if (sendRes.status === "FAILED") result.failed += 1;
      else if (sendRes.status === "DUPLICATE") result.duplicates += 1;
    }
  }

  // Yaklasan veya bugun vadesi gelen bekleyen cekler icin admin bildirimi
  const todayDate = parseDateOnly(params.todayStr);
  const in3Days = new Date(todayDate.getTime() + 3 * 24 * 60 * 60 * 1000);
  const dueChecks = await db.transaction.findMany({
    where: {
      deletedAt: null,
      status: "POSTED",
      method: "CHECK",
      checkStatus: "PENDING",
      checkDueDate: { lte: in3Days },
    },
    select: {
      id: true,
      amount: true,
      checkNo: true,
      checkDueDate: true,
      customer: { select: { fullName: true } },
    },
    take: 100,
  });

  for (const chk of dueChecks) {
    if (!chk.checkDueDate) continue;
    const dueStr = toDateOnlyString(chk.checkDueDate);
    const diff = diffDaysDateOnly(dueStr, params.todayStr);
    const created = await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "CHECK_DUE",
      title:
        diff < 0
          ? `Vadesi geçmiş çek: ${chk.checkNo ?? chk.id.slice(-6)}`
          : `Çek vadesi yaklaşıyor: ${formatDateTR(dueStr)}`,
      body: `${chk.customer?.fullName ?? "Müşteri"} · ${formatMoneyTR(chk.amount.toString())}`,
      href: "/dashboard/payments?tab=checks",
      dedupeKeyBase: `check_due:${chk.id}:${params.todayStr}`,
    });
    if (created > 0) result.checkDueInAppCreated += 1;
  }

  const balanceRes = await checkSmsBalanceAndAlert().catch(() => ({
    alerted: false,
  }));
  result.smsBalanceAlerted = balanceRes.alerted;

  return result;
}
