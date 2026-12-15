import { PassThrough } from "node:stream";
import { NextResponse } from "next/server";
import { z } from "zod";
import { diffDaysDateOnly } from "@/lib/finance-math";
import { getCurrentUser } from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { writeAdminReportsWorkbook } from "@/server/services/reports-excel.service";
import { getAdminReportsDashboard } from "@/server/services/reports.service";

const querySchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Başlangıç tarihi geçersiz."),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Bitiş tarihi geçersiz."),
  })
  .refine((v) => v.startDate <= v.endDate, "Başlangıç tarihi bitiş tarihinden sonra olamaz.")
  .refine(
    (v) => diffDaysDateOnly(v.endDate, v.startDate) <= 731,
    "Rapor aralığı en fazla 2 yıl (731 gün) olabilir.",
  );

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Rapor dışa aktarımına yalnızca yönetici erişebilir." },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    startDate: searchParams.get("startDate") ?? "",
    endDate: searchParams.get("endDate") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Tarih aralığı geçersiz." },
      { status: 400 },
    );
  }

  const report = await getAdminReportsDashboard(parsed.data, user);

  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  stream.on("data", (chunk: Buffer) => chunks.push(chunk));
  await writeAdminReportsWorkbook(report, stream);
  const buffer = Buffer.concat(chunks);

  await logAudit({
    userId: user.id,
    action: "REPORT_EXCEL_EXPORTED",
    entity: "AdminReport",
    entityId: `${parsed.data.startDate}_${parsed.data.endDate}`,
    newData: parsed.data,
  }).catch(() => undefined);

  const filename = `DROTAR_Rapor_${parsed.data.startDate}_${parsed.data.endDate}.xlsx`;
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
