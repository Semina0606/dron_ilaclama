import { formatDateTR, TIME_SLOT_CONFIG } from "@/lib/date";
import { notifyStaffInApp } from "@/server/services/in-app-notification.service";
import { findRiskyUpcomingAppointments } from "@/server/services/weather-alerts.service";

export interface WeatherAlertsJobResult {
  date: string;
  riskyCount: number;
  notified: number;
}

export async function runWeatherAlertsJob(params: {
  todayStr: string;
  now?: Date;
  fetcher?: typeof fetch;
}): Promise<WeatherAlertsJobResult> {
  const riskyAppointments = await findRiskyUpcomingAppointments({
    todayStr: params.todayStr,
    now: params.now,
    fetcher: params.fetcher,
  });

  let notified = 0;
  for (const item of riskyAppointments) {
    const slotLabel = TIME_SLOT_CONFIG[item.timeSlot].label;
    const count = await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "WEATHER_ALERT",
      title: `Hava riski: ${item.customerName} (${formatDateTR(item.date)} ${slotLabel})`,
      body: `${item.reason} Randevu ekranından tek tıkla erteleyip müşteriye bildirebilirsiniz.`,
      href: `/dashboard/appointments?postpone=${item.appointmentId}`,
      dedupeKeyBase: `weather_risk:${item.appointmentId}:${item.date}`,
    });
    notified += count;
  }

  return {
    date: params.todayStr,
    riskyCount: riskyAppointments.length,
    notified,
  };
}
