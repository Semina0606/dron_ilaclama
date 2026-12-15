import { NextResponse } from "next/server";
import { AppError } from "@/server/action";
import { AuthError, getCurrentUser, type SessionUser } from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { logger } from "@/server/services/logger";

export function sanitizePdfFilename(raw: string): string {
  const safe = raw
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return safe.endsWith(".pdf") ? safe : `${safe || "belge"}.pdf`;
}

export async function handlePdfRoute(params: {
  entity: string;
  entityId: string;
  filename: string;
  build: (actor: SessionUser) => Promise<Buffer>;
}): Promise<NextResponse> {
  const actor = await getCurrentUser();
  if (!actor) {
    return NextResponse.json(
      { error: "Bu belge için oturum açmanız gerekir." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const buffer = await params.build(actor);
    const filename = sanitizePdfFilename(params.filename);

    await logAudit({
      userId: actor.id,
      action: "PDF_EXPORTED",
      entity: params.entity,
      entityId: params.entityId,
      newData: { filename },
    }).catch(() => undefined);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${filename}"`,
        "Cache-Control": "no-store, private, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof AuthError || (err instanceof AppError && err.code === "FORBIDDEN")) {
      return NextResponse.json(
        { error: "Bu belgeye erişim yetkiniz bulunmuyor." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (err instanceof AppError && err.code === "NOT_FOUND") {
      return NextResponse.json(
        { error: err.message },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    logger.error(
      {
        entity: params.entity,
        entityId: params.entityId,
        errMessage: err instanceof Error ? err.message : String(err),
      },
      "PDF oluşturulurken beklenmeyen hata oluştu.",
    );
    return NextResponse.json(
      { error: "PDF belgesi oluşturulamadı. Lütfen tekrar deneyin." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
