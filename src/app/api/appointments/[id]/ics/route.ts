import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import { buildAppointmentIcs } from "@/lib/ics";
import { AuthError, requireCustomerId, requireUser } from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import { logger } from "@/server/services/logger";

const idParamSchema = z.string().trim().min(1).max(64);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    const isForbidden = err instanceof AuthError && err.code === "FORBIDDEN";
    return NextResponse.json(
      {
        error: isForbidden
          ? err.message
          : "Bu işlem için oturum açmanız gerekiyor.",
      },
      { status: isForbidden ? 403 : 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const rawParams = await context.params;
  const parsedId = idParamSchema.safeParse(rawParams.id);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz randevu kimliği." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const appointment = await db.appointment.findFirst({
      where: { id: parsedId.data, deletedAt: null },
      select: {
        id: true,
        customerId: true,
        date: true,
        timeSlot: true,
        estimatedDecare: true,
        serviceType: true,
        status: true,
        leadFullName: true,
        leadRegion: true,
        customer: { select: { fullName: true, region: true } },
        field: { select: { name: true, locationText: true } },
      },
    });

    if (!appointment) {
      return NextResponse.json(
        { error: "Randevu bulunamadı." },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    if (user.role === "CUSTOMER") {
      try {
        const { customerId } = await requireCustomerId();
        if (appointment.customerId !== customerId) {
          return NextResponse.json(
            { error: "Bu randevuya erişim yetkiniz bulunmuyor." },
            { status: 403, headers: { "Cache-Control": "no-store" } },
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Bu randevuya erişim yetkiniz bulunmuyor." },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    if (appointment.status !== "APPROVED" && appointment.status !== "COMPLETED") {
      return NextResponse.json(
        {
          error:
            "Takvim dosyası yalnızca onaylanan randevular için indirilebilir.",
        },
        { status: 409, headers: { "Cache-Control": "no-store" } },
      );
    }

    const profile = await getOrCreateBusinessProfile();
    const icsContent = buildAppointmentIcs({
      id: appointment.id,
      date: toDateOnlyString(appointment.date),
      timeSlot: appointment.timeSlot,
      customerName:
        appointment.customer?.fullName ?? appointment.leadFullName ?? "Müşteri",
      serviceType: appointment.serviceType,
      estimatedDecare: appointment.estimatedDecare.toString(),
      fieldName: appointment.field?.name ?? null,
      location:
        appointment.field?.locationText ||
        appointment.customer?.region ||
        appointment.leadRegion ||
        null,
      companyName: profile.companyName || "DROTAR",
    });

    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;
    await logAudit({
      userId: user.id,
      action: "APPOINTMENT_ICS_EXPORTED",
      entity: "Appointment",
      entityId: appointment.id,
      ip,
    }).catch(() => undefined);

    const safeId = appointment.id.replace(/[^a-zA-Z0-9_-]/g, "");
    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="drotar-randevu-${safeId}.ics"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    logger.error(
      { errMessage: err instanceof Error ? err.message : String(err) },
      "ICS takvim dosyası oluşturulurken hata oluştu.",
    );
    return NextResponse.json(
      { error: "Takvim dosyası oluşturulamadı." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
