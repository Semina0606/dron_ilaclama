import { db } from "@/lib/db";
import {
  formatDateTR,
  formatDecareTR,
  TIME_SLOT_CONFIG,
  toDateOnlyString,
} from "@/lib/date";
import {
  buildNotificationDedupeKey,
  isAppointmentInReminderWindow,
  isWithinAllowedSendHours,
  renderMessageTemplate,
  type TemplateVariableValues,
} from "@/lib/notification-templates";
import {
  getMessageTemplate,
  getOrCreateReminderSettings,
} from "@/server/services/notification-settings.service";
import { sendNotification } from "@/server/services/notification.service";
import { getBusinessNotificationContext } from "@/server/services/payment-reminder.service";

export interface AppointmentRemindersJobResult {
  date: string;
  skippedQuietHours: boolean;
  evaluated: number;
  sent: number;
  failed: number;
  duplicates: number;
  optOutSkipped: number;
}

export async function runAppointmentRemindersJob(params: {
  todayStr: string;
  now?: Date;
}): Promise<AppointmentRemindersJobResult> {
  const now = params.now ?? new Date();
  const [settings, biz] = await Promise.all([
    getOrCreateReminderSettings(),
    getBusinessNotificationContext(),
  ]);

  const result: AppointmentRemindersJobResult = {
    date: params.todayStr,
    skippedQuietHours: false,
    evaluated: 0,
    sent: 0,
    failed: 0,
    duplicates: 0,
    optOutSkipped: 0,
  };

  if (
    !isWithinAllowedSendHours(
      now,
      settings.quietHourStart,
      settings.quietHourEnd,
    )
  ) {
    result.skippedQuietHours = true;
    return result;
  }

  if (settings.appointmentDaysBefore <= 0) {
    return result;
  }

  const appointments = await db.appointment.findMany({
    where: {
      deletedAt: null,
      status: "APPROVED",
    },
    select: {
      id: true,
      customerId: true,
      date: true,
      timeSlot: true,
      estimatedDecare: true,
      status: true,
      leadFullName: true,
      leadPhone: true,
      leadEmail: true,
      customer: {
        select: {
          fullName: true,
          phone: true,
          email: true,
          reminderOptOut: true,
        },
      },
    },
    take: 500,
  });

  for (const appt of appointments) {
    const apptDateStr = toDateOnlyString(appt.date);
    if (
      !isAppointmentInReminderWindow({
        appointmentDate: apptDateStr,
        status: appt.status,
        todayStr: params.todayStr,
        appointmentDaysBefore: settings.appointmentDaysBefore,
      })
    ) {
      continue;
    }

    result.evaluated += 1;

    if (appt.customer?.reminderOptOut) {
      result.optOutSkipped += 1;
      continue;
    }

    const name = appt.customer?.fullName ?? appt.leadFullName ?? "Müşteri";
    const phone = appt.customer?.phone ?? appt.leadPhone ?? "";
    const email = appt.customer?.email ?? appt.leadEmail ?? null;
    const slotLabel = TIME_SLOT_CONFIG[appt.timeSlot].label;

    const vars: TemplateVariableValues = {
      Ad: name,
      Tarih: `${formatDateTR(apptDateStr)} (${slotLabel})`,
      Dönüm: formatDecareTR(appt.estimatedDecare.toString()),
      Firma: biz.companyName,
      Telefon: biz.phone,
    };

    const channels: Array<"SMS" | "EMAIL"> = [];
    if (settings.smsEnabled && phone) channels.push("SMS");
    if (settings.emailEnabled && email) channels.push("EMAIL");

    for (const channel of channels) {
      const tpl = await getMessageTemplate("APPOINTMENT_REMINDER", channel);
      if (!tpl.active) continue;

      const message = renderMessageTemplate(tpl.body, vars, {
        smsSignature: channel === "SMS" ? biz.smsSignature : undefined,
      });
      const subject =
        channel === "EMAIL" && tpl.subject
          ? renderMessageTemplate(tpl.subject, vars)
          : null;

      const dedupeKey = buildNotificationDedupeKey(
        `appointment_reminder_${channel.toLowerCase()}`,
        appt.id,
        params.todayStr,
      );

      const sendRes = await sendNotification({
        customerId: appt.customerId,
        appointmentId: appt.id,
        channel,
        template: "APPOINTMENT_REMINDER",
        recipient: channel === "SMS" ? phone : (email ?? ""),
        subject,
        message,
        dedupeKey,
      });

      if (sendRes.status === "SENT") result.sent += 1;
      else if (sendRes.status === "FAILED") result.failed += 1;
      else if (sendRes.status === "DUPLICATE") result.duplicates += 1;
    }
  }

  return result;
}
