import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import { buildAppointmentIcs } from "@/lib/ics";
import { AuthError, requireCustomerId, requireUser } from "@/server/dal/guards";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let user;
  try {
    user = await requireUser();
  } catch (err) {
    const status = err instanceof AuthError && err.code === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json(
      { error: "Bu işlem için oturum açmanız gerekiyor." },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { id } = await context.params;
  const appointment = await db.appointment.findFirst({
    where: { id, deletedAt: null },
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

  // CUSTOMER icin IDOR korumasi: yalnizca kendi randevusunun .ics dosyasini indirebilir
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
      { error: "Takvim dosyası yalnızca onaylanan randevular için indirilebilir." },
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

  const safeId = appointment.id.replace(/[^a-zA-Z0-9_-]/g, "");
  return new NextResponse(icsContent, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="drotar-randevu-${safeId}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
