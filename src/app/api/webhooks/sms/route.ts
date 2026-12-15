import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { logger } from "@/server/services/logger";
import { verifySmsWebhookSignature } from "@/server/services/notification-providers";

const smsDeliveryWebhookSchema = z.object({
  providerRef: z.string().trim().min(1).max(120),
  deliveryStatus: z.enum(["DELIVERED", "UNDELIVERED", "EXPIRED", "PENDING"]),
  error: z.string().trim().max(300).optional(),
});

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-sms-signature");
  const secret = process.env.SMS_WEBHOOK_SECRET;

  if (!verifySmsWebhookSignature(rawBody, signature, secret)) {
    logger.warn(
      { event: "sms_webhook_invalid_signature" },
      "Geçersiz imzalı SMS teslim raporu reddedildi.",
    );
    return NextResponse.json({ error: "Geçersiz imza." }, { status: 401 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Geçersiz JSON." }, { status: 400 });
  }

  const parsed = smsDeliveryWebhookSchema.safeParse(parsedBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz teslim raporu verisi." },
      { status: 400 },
    );
  }

  try {
    const updated = await db.notificationLog.updateMany({
      where: { providerRef: parsed.data.providerRef, channel: "SMS" },
      data: {
        deliveryStatus: parsed.data.deliveryStatus,
        ...(parsed.data.deliveryStatus === "UNDELIVERED"
          ? {
              status: "FAILED",
              error: parsed.data.error ?? "Operatör teslim edilemedi bildirdi.",
            }
          : {}),
      },
    });

    return NextResponse.json(
      { ok: true, updated: updated.count },
      { status: 200 },
    );
  } catch (err) {
    logger.error(
      { errMessage: err instanceof Error ? err.message : String(err) },
      "SMS teslim raporu işlenirken hata oluştu.",
    );
    return NextResponse.json(
      { error: "Teslim raporu kaydedilemedi." },
      { status: 500 },
    );
  }
}
