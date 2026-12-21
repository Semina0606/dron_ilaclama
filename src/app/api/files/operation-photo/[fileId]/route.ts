import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/server/action";
import {
  AuthError,
  getCurrentUser,
  isMaintenanceMode,
} from "@/server/dal/guards";
import { getSignedOperationPhotoUrl } from "@/server/services/spray-log.service";

const photoQuerySchema = z.object({
  fileId: z.string().trim().min(1).max(64),
  format: z.enum(["redirect", "json"]).default("redirect"),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ fileId: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Oturum açmanız gerekir." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  if (isMaintenanceMode() && user.role !== "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Sistem şu anda planlı bakım modundadır. Lütfen daha sonra tekrar deneyin.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { fileId } = await context.params;
  const { searchParams } = new URL(request.url);
  const parsed = photoQuerySchema.safeParse({
    fileId,
    format: searchParams.get("format") ?? "redirect",
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Geçersiz dosya kimliği veya biçim parametresi." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const signed = await getSignedOperationPhotoUrl({
      fileId: parsed.data.fileId,
      actor: user,
    });
    if (parsed.data.format === "json") {
      return NextResponse.json(signed, {
        status: 200,
        headers: { "Cache-Control": "no-store, private" },
      });
    }
    return NextResponse.redirect(signed.url, {
      status: 302,
      headers: { "Cache-Control": "no-store, private" },
    });
  } catch (err) {
    if (
      err instanceof AuthError ||
      (err instanceof AppError && err.code === "FORBIDDEN")
    ) {
      return NextResponse.json(
        { error: "Bu fotoğrafa erişim yetkiniz yok." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      return NextResponse.json(
        { error: err.message },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Fotoğraf bağlantısı oluşturulamadı." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
