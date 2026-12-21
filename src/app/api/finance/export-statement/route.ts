import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireRole } from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { buildCustomerStatementExcelBuffer } from "@/server/services/finance-excel.service";
import { hit } from "@/server/services/ratelimit.service";

const bodySchema = z.object({
  customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
});

export async function POST(request: Request) {
  try {
    const user = await requireRole(["ADMIN"]);
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;

    const rl = await hit(`export-statement:${user.id}`, 20, 15 * 60);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Çok fazla dışa aktarım isteği. Lütfen ${rl.retryAfterSec} saniye sonra tekrar deneyin.`,
        },
        { status: 429 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = bodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Geçersiz müşteri kimliği." },
        { status: 400 },
      );
    }

    const result = await buildCustomerStatementExcelBuffer(
      parsed.data.customerId,
    );
    if (!result) {
      return NextResponse.json(
        { error: "Müşteri kaydı bulunamadı." },
        { status: 404 },
      );
    }

    await logAudit({
      userId: user.id,
      action: "EXPORT",
      entity: "CustomerStatement",
      entityId: parsed.data.customerId,
      newData: { format: "xlsx", filename: result.filename },
      ip,
    });

    return new Response(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${result.filename}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.code === "UNAUTHENTICATED" ? 401 : 403 },
      );
    }
    return NextResponse.json(
      { error: "Cari hesap ekstresi oluşturulamadı." },
      { status: 500 },
    );
  }
}
