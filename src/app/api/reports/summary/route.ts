import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/dal/guards";
import { getAdminReportsDashboard } from "@/server/services/reports.service";

const querySchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  })
  .refine((v) => v.startDate <= v.endDate);

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Rapor verilerine yalnızca yönetici erişebilir." },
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
      { error: "Geçerli başlangıç ve bitiş tarihi gereklidir." },
      { status: 400 },
    );
  }

  const report = await getAdminReportsDashboard(parsed.data, user);
  return NextResponse.json(report, {
    status: 200,
    headers: { "Cache-Control": "no-store, private" },
  });
}
