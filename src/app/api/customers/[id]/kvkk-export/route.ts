import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  AuthError,
  requireRole,
  resolveCustomerIdByUserId,
} from "@/server/dal/guards";
import { AppError } from "@/server/action";
import { logAudit } from "@/server/services/audit.service";
import { buildCustomerKvkkExcelBuffer } from "@/server/services/kvkk-excel.service";
import { exportCustomerKvkkData } from "@/server/services/kvkk.service";

const paramsSchema = z.object({
  id: z.string().trim().min(1).max(64),
  format: z.enum(["json", "xlsx"]).default("json"),
});

function sanitizeFileSlug(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "musteri";
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireRole(["ADMIN", "CUSTOMER"]);
    const rawParams = await context.params;
    const rawFormat = request.nextUrl.searchParams.get("format") ?? "json";

    const parsed = paramsSchema.safeParse({
      id: rawParams.id,
      format: rawFormat,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Geçersiz müşteri kimliği veya dışa aktarım formatı." },
        { status: 400 },
      );
    }

    const { id, format } = parsed.data;

    if (user.role === "CUSTOMER") {
      const ownCustomerId = await resolveCustomerIdByUserId(user.id);
      if (!ownCustomerId || ownCustomerId !== id) {
        return NextResponse.json(
          { error: "Bu müşteri verisine erişim yetkiniz bulunmuyor." },
          { status: 403 },
        );
      }
    }

    const payload = await exportCustomerKvkkData(id);
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;

    await logAudit({
      userId: user.id,
      action: "CUSTOMER_KVKK_EXPORTED",
      entity: "Customer",
      entityId: id,
      newData: { format },
      ip,
    });

    const slug = sanitizeFileSlug(id);

    if (format === "xlsx") {
      const buffer = await buildCustomerKvkkExcelBuffer(payload);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="kvkk-musteri-${slug}.xlsx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="kvkk-musteri-${slug}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.code === "UNAUTHENTICATED" ? 401 : 403 },
      );
    }
    if (err instanceof AppError) {
      const status = err.code === "NOT_FOUND" ? 404 : 400;
      return NextResponse.json({ error: err.message }, { status });
    }
    return NextResponse.json(
      { error: "KVKK veri dışa aktarımı sırasında hata oluştu." },
      { status: 500 },
    );
  }
}
