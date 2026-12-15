import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/server/action";
import {
  AuthError,
  getCurrentUser,
  isMaintenanceMode,
  type SessionUser,
} from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { logger } from "@/server/services/logger";

const entityIdSchema = z.string().trim().min(1).max(64);

export function sanitizePdfFilename(raw: string): string {
  const safe = raw
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return safe.endsWith(".pdf") ? safe : `${safe || "belge"}.pdf`;
}

async function resolveClientIp(): Promise<string | null> {
  try {
    const hdrs = await headers();
    return (
      hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      hdrs.get("x-real-ip") ??
      null
    );
  } catch {
    return null;
  }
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
  if (isMaintenanceMode() && actor.role !== "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Sistem şu anda planlı bakım modundadır. Lütfen daha sonra tekrar deneyin.",
      },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const parsedId = entityIdSchema.safeParse(params.entityId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Geçersiz kayıt kimliği." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const buffer = await params.build(actor);
    const filename = sanitizePdfFilename(params.filename);
    const ip = await resolveClientIp();

    await logAudit({
      userId: actor.id,
      action: "PDF_EXPORTED",
      entity: params.entity,
      entityId: parsedId.data,
      newData: { filename },
      ip,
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
    if (
      err instanceof AuthError ||
      (err instanceof AppError && err.code === "FORBIDDEN")
    ) {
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
        entityId: parsedId.data,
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
