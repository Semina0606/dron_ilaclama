import { NextResponse } from "next/server";
import { AuthError, requireRole } from "@/server/dal/guards";
import { generateCustomerTemplateBuffer } from "@/server/services/customer-import.service";

export async function GET() {
  try {
    await requireRole(["ADMIN", "OPERATOR"]);
  } catch (err) {
    const status = err instanceof AuthError && err.code === "FORBIDDEN" ? 403 : 401;
    return NextResponse.json(
      { error: "Bu işlem için yetkiniz yok." },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const buffer = await generateCustomerTemplateBuffer();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="drotar-musteri-sablonu.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Şablon dosyası oluşturulamadı." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
