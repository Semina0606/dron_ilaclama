"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  getWeatherPreviewSchema,
  postponeAppointmentWeatherSchema,
  updateWeatherSettingsSchema,
} from "@/lib/validators/weather";
import type { WeatherForecastDTO } from "@/lib/weather";
import { safeAction, type ActionResult } from "@/server/action";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import { postponeAppointmentForWeatherRecord } from "@/server/services/weather-alerts.service";
import {
  getWeatherForFieldOrDefault,
  type WeatherSettingsDTO,
} from "@/server/services/weather.service";

const updateWeatherSettingsHandler = safeAction({
  schema: updateWeatherSettingsSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const previous = await getOrCreateBusinessProfile();
    const updated = await db.businessProfile.update({
      where: { id: previous.id },
      data: {
        weatherWindSafeMax: new Prisma.Decimal(input.weatherWindSafeMax.toFixed(2)),
        weatherWindCautionMax: new Prisma.Decimal(
          input.weatherWindCautionMax.toFixed(2),
        ),
        weatherPrecipProbMax: input.weatherPrecipProbMax,
        defaultLocationName: input.defaultLocationName,
        defaultLat:
          input.defaultLat !== null
            ? new Prisma.Decimal(input.defaultLat.toFixed(6))
            : null,
        defaultLng:
          input.defaultLng !== null
            ? new Prisma.Decimal(input.defaultLng.toFixed(6))
            : null,
      },
    });

    const dto: WeatherSettingsDTO = {
      windSafeMax: Number(updated.weatherWindSafeMax),
      windCautionMax: Number(updated.weatherWindCautionMax),
      precipProbMax: updated.weatherPrecipProbMax,
      defaultLocationName: updated.defaultLocationName,
      defaultLat: updated.defaultLat !== null ? Number(updated.defaultLat) : null,
      defaultLng: updated.defaultLng !== null ? Number(updated.defaultLng) : null,
    };

    setAudit({
      action: "WEATHER_SETTINGS_UPDATED",
      entity: "BusinessProfile",
      entityId: updated.id,
      oldData: {
        windSafeMax: Number(previous.weatherWindSafeMax),
        windCautionMax: Number(previous.weatherWindCautionMax),
        precipProbMax: previous.weatherPrecipProbMax,
        defaultLocationName: previous.defaultLocationName,
      },
      newData: dto,
    });

    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");
    revalidatePath("/dashboard/operations");

    return dto;
  },
});

export async function updateWeatherSettingsAction(
  rawInput: unknown,
): Promise<ActionResult<WeatherSettingsDTO>> {
  return updateWeatherSettingsHandler(rawInput);
}

const getWeatherPreviewHandler = safeAction({
  schema: getWeatherPreviewSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input }) => {
    const forecast = await getWeatherForFieldOrDefault({
      fieldId: input.fieldId ?? null,
    });
    return { forecast };
  },
});

export async function getWeatherPreviewAction(
  rawInput: unknown,
): Promise<ActionResult<{ forecast: WeatherForecastDTO | null }>> {
  return getWeatherPreviewHandler(rawInput);
}

const postponeAppointmentWeatherHandler = safeAction({
  schema: postponeAppointmentWeatherSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await postponeAppointmentForWeatherRecord({
      appointmentId: input.appointmentId,
      newDate: input.newDate,
      newTimeSlot: input.newTimeSlot,
      note: input.note,
      sendCustomerNotification: input.sendCustomerNotification,
    });

    setAudit({
      action: "APPOINTMENT_POSTPONED_WEATHER",
      entity: "Appointment",
      entityId: res.appointmentId,
      oldData: { date: res.previousDate },
      newData: {
        date: res.newDate,
        timeSlot: input.newTimeSlot,
        notificationSent: res.notificationSent,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");
    revalidatePath("/portal");
    revalidatePath("/portal/randevular");

    return res;
  },
});

export async function postponeAppointmentWeatherAction(rawInput: unknown): Promise<
  ActionResult<{
    appointmentId: string;
    previousDate: string;
    newDate: string;
    notificationSent: boolean;
  }>
> {
  return postponeAppointmentWeatherHandler(rawInput);
}
