import { db } from "@/lib/db";
import {
  addDaysDateOnly,
  formatDateTR,
  formatDecareTR,
  parseDateOnly,
  TIME_SLOT_CONFIG,
  toDateOnlyString,
} from "@/lib/date";
import {
  buildNotificationDedupeKey,
  renderMessageTemplate,
  type TemplateVariableValues,
} from "@/lib/notification-templates";
import {
  evaluateFlightSuitability,
  resolveFallbackCoordinates,
  type FlightSuitabilityLevel,
} from "@/lib/weather";
import { AppError } from "@/server/action";
import { rescheduleAppointmentRecord } from "@/server/services/appointment.service";
import {
  getMessageTemplate,
  getOrCreateReminderSettings,
} from "@/server/services/notification-settings.service";
import { sendNotification } from "@/server/services/notification.service";
import { getBusinessNotificationContext } from "@/server/services/payment-reminder.service";
import {
  getWeatherForecastForCoords,
  getWeatherSettings,
} from "@/server/services/weather.service";

export interface RiskyAppointmentWeatherDTO {
  appointmentId: string;
  date: string;
  timeSlot: "MORNING" | "NOON" | "AFTERNOON";
  customerName: string;
  fieldName: string | null;
  locationLabel: string;
  maxWindKmh: number;
  maxPrecipProbability: number;
  totalPrecipMm: number;
  suitability: FlightSuitabilityLevel;
  reason: string;
  isStale: boolean;
}

export async function findRiskyUpcomingAppointments(params: {
  todayStr: string;
  now?: Date;
  fetcher?: typeof fetch;
}): Promise<RiskyAppointmentWeatherDTO[]> {
  const settings = await getWeatherSettings();
  const endDateStr = addDaysDateOnly(params.todayStr, 2);

  const appointments = await db.appointment.findMany({
    where: {
      deletedAt: null,
      status: "APPROVED",
      date: {
        gte: parseDateOnly(params.todayStr),
        lte: parseDateOnly(endDateStr),
      },
    },
    orderBy: [{ date: "asc" }, { timeSlot: "asc" }],
    take: 50,
    select: {
      id: true,
      date: true,
      timeSlot: true,
      leadFullName: true,
      leadRegion: true,
      customer: { select: { fullName: true, region: true } },
      field: {
        select: {
          name: true,
          locationText: true,
          lat: true,
          lng: true,
        },
      },
    },
  });

  const risky: RiskyAppointmentWeatherDTO[] = [];

  for (const appt of appointments) {
    const dateStr = toDateOnlyString(appt.date);
    const coords = resolveFallbackCoordinates({
      fieldLat: appt.field?.lat !== null && appt.field?.lat !== undefined ? Number(appt.field.lat) : null,
      fieldLng: appt.field?.lng !== null && appt.field?.lng !== undefined ? Number(appt.field.lng) : null,
      fieldLocationLabel: appt.field?.locationText || appt.field?.name || null,
      regionText: appt.customer?.region || appt.leadRegion || null,
      businessLat: settings.defaultLat,
      businessLng: settings.defaultLng,
      businessLocationName: settings.defaultLocationName,
    });

    const forecast = await getWeatherForecastForCoords({
      lat: coords.lat,
      lng: coords.lng,
      locationLabel: coords.locationLabel,
      thresholds: settings,
      now: params.now,
      fetcher: params.fetcher,
    });
    if (!forecast) continue;

    const daySummary = forecast.dailySummary.find((d) => d.date === dateStr);
    if (!daySummary || daySummary.suitability !== "RISKY") continue;

    const meta = evaluateFlightSuitability({
      windKmh: daySummary.maxWindKmh,
      precipProbability: daySummary.maxPrecipProbability,
      precipMm: daySummary.totalPrecipMm,
      thresholds: settings,
    });

    risky.push({
      appointmentId: appt.id,
      date: dateStr,
      timeSlot: appt.timeSlot,
      customerName: appt.customer?.fullName || appt.leadFullName || "Müşteri",
      fieldName: appt.field?.name ?? null,
      locationLabel: coords.locationLabel,
      maxWindKmh: daySummary.maxWindKmh,
      maxPrecipProbability: daySummary.maxPrecipProbability,
      totalPrecipMm: daySummary.totalPrecipMm,
      suitability: daySummary.suitability,
      reason: meta.reason,
      isStale: forecast.isStale,
    });
  }

  return risky;
}

export async function postponeAppointmentForWeatherRecord(params: {
  appointmentId: string;
  newDate: string;
  newTimeSlot: "MORNING" | "NOON" | "AFTERNOON";
  note?: string;
  sendCustomerNotification: boolean;
}): Promise<{
  appointmentId: string;
  previousDate: string;
  newDate: string;
  notificationSent: boolean;
}> {
  const appt = await db.appointment.findFirst({
    where: { id: params.appointmentId, deletedAt: null },
    select: {
      id: true,
      customerId: true,
      date: true,
      timeSlot: true,
      estimatedDecare: true,
      leadFullName: true,
      leadPhone: true,
      leadEmail: true,
      customer: {
        select: {
          fullName: true,
          phone: true,
          email: true,
        },
      },
    },
  });
  if (!appt) {
    throw new AppError("NOT_FOUND", "Randevu kaydı bulunamadı.");
  }

  const prev = await rescheduleAppointmentRecord({
    id: params.appointmentId,
    dateStr: params.newDate,
    timeSlot: params.newTimeSlot,
    preferredNote: params.note || "Hava koşulları nedeniyle ertelendi.",
    actorRole: "ADMIN",
  });

  let notificationSent = false;
  if (params.sendCustomerNotification) {
    const [settings, biz] = await Promise.all([
      getOrCreateReminderSettings(),
      getBusinessNotificationContext(),
    ]);
    const recipientName = appt.customer?.fullName || appt.leadFullName || "Müşteri";
    const recipientPhone = appt.customer?.phone || appt.leadPhone || "";
    const recipientEmail = appt.customer?.email || appt.leadEmail || "";
    const slotLabel = TIME_SLOT_CONFIG[params.newTimeSlot].label;
    const vars: TemplateVariableValues = {
      Ad: recipientName,
      Tarih: `${formatDateTR(params.newDate)} (${slotLabel})`,
      Dönüm: formatDecareTR(appt.estimatedDecare.toFixed(2)),
      Firma: biz.companyName,
      Telefon: biz.phone,
    };

    if (settings.smsEnabled && recipientPhone) {
      const tpl = await getMessageTemplate("APPOINTMENT_POSTPONED_WEATHER", "SMS");
      if (tpl.active) {
        const res = await sendNotification({
          customerId: appt.customerId,
          appointmentId: appt.id,
          channel: "SMS",
          template: "APPOINTMENT_POSTPONED_WEATHER",
          recipient: recipientPhone,
          message: renderMessageTemplate(tpl.body, vars),
          dedupeKey: buildNotificationDedupeKey(
            "SMS:APPOINTMENT_POSTPONED_WEATHER",
            `${appt.id}:${params.newDate}:${params.newTimeSlot}`,
            params.newDate,
          ),
        });
        if (res.status === "SENT") notificationSent = true;
      }
    }

    if (settings.emailEnabled && recipientEmail) {
      const tpl = await getMessageTemplate("APPOINTMENT_POSTPONED_WEATHER", "EMAIL");
      if (tpl.active) {
        const res = await sendNotification({
          customerId: appt.customerId,
          appointmentId: appt.id,
          channel: "EMAIL",
          template: "APPOINTMENT_POSTPONED_WEATHER",
          recipient: recipientEmail,
          subject: renderMessageTemplate(
            tpl.subject || "{Firma} — Hava Koşulları Nedeniyle Randevu Güncellemesi",
            vars,
          ),
          message: renderMessageTemplate(tpl.body, vars),
          dedupeKey: buildNotificationDedupeKey(
            "EMAIL:APPOINTMENT_POSTPONED_WEATHER",
            `${appt.id}:${params.newDate}:${params.newTimeSlot}`,
            params.newDate,
          ),
        });
        if (res.status === "SENT") notificationSent = true;
      }
    }
  }

  return {
    appointmentId: appt.id,
    previousDate: toDateOnlyString(prev.date),
    newDate: params.newDate,
    notificationSent,
  };
}
