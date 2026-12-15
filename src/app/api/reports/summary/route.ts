import { NextResponse } from "next/server";
import { z } from "zod";
import { diffDaysDateOnly } from "@/lib/finance-math";
import { getCurrentUser } from "@/server/dal/guards";
import { logger } from "@/server/services/logger";
import { getAdminReportsDashboard } from "@/server/services/reports.service";

const querySchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((v) => v.startDate <= v.endDate, "Başlangıç tarihi bitiş tarihinden sonra olamaz.")
  .refine(
    (v) => diffDaysDateOnly(v.endDate, v.startDate) <= 731,
    "Rapor aralığı en fazla 2 yıl (731 gün) olabilir.",
  );

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Oturum gerekli." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Rapor verilerine yalnızca yönetici erişebilir." },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    startDate: searchParams.get("startDate") ?? "",
    endDate: searchParams.get("endDate") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Geçerli başlangıç ve bitiş tarihi gereklidir.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const report = await getAdminReportsDashboard(parsed.data, user);
    return NextResponse.json(report, {
      status: 200,
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch (err) {
    logger.error(
      { errMessage: err instanceof Error ? err.message : String(err) },
      "Rapor özeti hesaplanırken hata oluştu.",
    );
    return NextResponse.json(
      { error: "Rapor verileri yüklenemedi." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
