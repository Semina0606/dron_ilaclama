"use server";

import { revalidatePath } from "next/cache";
import { maskPhoneTR } from "@/lib/format";
import { createPublicAppointmentSchema } from "@/lib/validators/appointment";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { createAppointmentRecord } from "@/server/services/appointment.service";
import * as ratelimit from "@/server/services/ratelimit.service";

async function verifyTurnstileIfConfigured(
  token: string,
  ip: string | null,
): Promise<void> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    return;
  }

  if (!token.trim()) {
    throw new AppError(
      "VALIDATION",
      "Lütfen robot doğrulamasını tamamlayın.",
    );
  }

  const body = new URLSearchParams();
  body.set("secret", secret);
  body.set("response", token.trim());
  if (ip) {
    body.set("remoteip", ip);
  }

  let ok = false;
  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
    );
    const data = (await response.json()) as { success?: boolean };
    ok = Boolean(data.success);
  } catch {
    ok = false;
  }

  if (!ok) {
    throw new AppError(
      "VALIDATION",
      "Güvenlik doğrulaması başarısız oldu. Lütfen tekrar deneyin.",
    );
  }
}

const createPublicAppointmentHandler = safeAction({
  schema: createPublicAppointmentSchema,
  allowPublic: true,
  handler: async ({ input, ip, setAudit }) => {
    const ipKey = (ip ?? "unknown").toLowerCase();
    const rateIp = await ratelimit.hit(`public-appt:ip:${ipKey}`, 5, 900);
    if (!rateIp.allowed) {
      throw new AppError(
        "RATE_LIMITED",
        "Çok fazla randevu talebi gönderildi. Lütfen birkaç dakika bekleyin.",
        { retryAfterSec: rateIp.retryAfterSec },
      );
    }

    const ratePhone = await ratelimit.hit(
      `public-appt:phone:${input.phone}`,
      3,
      900,
    );
    if (!ratePhone.allowed) {
      throw new AppError(
        "RATE_LIMITED",
        "Bu telefon numarasıyla kısa süre içinde çok fazla talep gönderildi.",
        { retryAfterSec: ratePhone.retryAfterSec },
      );
    }

    // Honeypot: botlar gizli alanı doldurursa sessizce başarılı görünür ama kayıt açılmaz
    if (input.website && input.website.trim().length > 0) {
      return {
        received: true as const,
        message:
          "Randevu talebiniz alındı. Ekibimiz en kısa sürede sizinle iletişime geçecektir.",
      };
    }

    await verifyTurnstileIfConfigured(input.turnstileToken, ip);

    const created = await createAppointmentRecord({
      customerId: null,
      fieldId: null,
      dateStr: input.date,
      timeSlot: input.timeSlot,
      estimatedDecare: input.estimatedDecare,
      serviceType: input.serviceType,
      status: "PENDING",
      source: "PUBLIC",
      preferredNote: input.preferredNote,
      leadFullName: input.fullName,
      leadPhone: input.phone,
      leadEmail: input.email,
      leadRegion: input.region,
    });

    setAudit({
      action: "PUBLIC_APPOINTMENT_REQUESTED",
      entity: "Appointment",
      entityId: created.id,
      newData: {
        date: input.date,
        timeSlot: input.timeSlot,
        region: input.region,
        phone: maskPhoneTR(input.phone),
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/appointments");

    // Başka müşteri veya iç ID sızdırmadan genel Türkçe onay yanıtı döner
    return {
      received: true as const,
      message:
        "Randevu talebiniz alındı. Ekibimiz uygunluğu kontrol edip en kısa sürede sizinle iletişime geçecektir.",
    };
  },
});

export async function createPublicAppointmentAction(
  rawInput: unknown,
): Promise<ActionResult<{ received: true; message: string }>> {
  return createPublicAppointmentHandler(rawInput);
}
