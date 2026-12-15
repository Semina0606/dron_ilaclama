import { PassThrough, Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getIstanbulTodayString } from "@/lib/date";
import { exportExcelSchema } from "@/lib/validators/finance";
import { AuthError, requireRole } from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { writeFinanceReportWorkbook } from "@/server/services/finance-excel.service";
import { hit } from "@/server/services/ratelimit.service";

export async function POST(request: Request) {
  try {
    const user = await requireRole(["ADMIN"]);
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;

    // Rate limit: 15 dakikada en fazla 15 Excel indirme
    const rl = await hit(`export-excel:${user.id}`, 15, 15 * 60);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Çok fazla dışa aktarım isteği. Lütfen ${rl.retryAfterSec} saniye sonra tekrar deneyin.`,
        },
        { status: 429 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = exportExcelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Geçersiz Excel dışa aktarım parametreleri.",
        },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const todayStr = getIstanbulTodayString();
    const filename = `DROTAR_Rapor_${todayStr}.xlsx`;

    await logAudit({
      userId: user.id,
      action: "EXPORT",
      entity: "FinanceReport",
      entityId: `${input.startDate}_${input.endDate}`,
      newData: {
        format: "xlsx",
        startDate: input.startDate,
        endDate: input.endDate,
        type: input.type,
        category: input.category ?? null,
        customerId: input.customerId ?? null,
      },
      ip,
    });

    const passThrough = new PassThrough();
    void writeFinanceReportWorkbook(input, passThrough).catch((err) => {
      passThrough.destroy(err instanceof Error ? err : new Error("Export failed"));
    });

    const webStream = Readable.toWeb(passThrough) as ReadableStream<Uint8Array>;

    return new Response(webStream, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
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
      { error: "Excel dışa aktarımı sırasında beklenmeyen bir hata oluştu." },
      { status: 500 },
    );
  }
}
