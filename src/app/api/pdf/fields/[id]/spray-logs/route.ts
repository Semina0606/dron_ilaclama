import React from "react";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handlePdfRoute } from "@/server/pdf/pdf-response";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";
import { FieldSprayLogReportPdf } from "@/server/pdf/spray-log-pdf";
import { getFieldSprayLogReportPdfData } from "@/server/services/spray-log-pdf.service";

const querySchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    dateFrom: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v))
      .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Başlangıç tarihi geçersiz."),
    dateTo: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v))
      .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Bitiş tarihi geçersiz."),
  })
  .refine(
    (v) => !v.dateFrom || !v.dateTo || v.dateFrom <= v.dateTo,
    "Başlangıç tarihi bitiş tarihinden sonra olamaz.",
  );

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    id,
    dateFrom: searchParams.get("dateFrom") ?? undefined,
    dateTo: searchParams.get("dateTo") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz sorgu parametreleri." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  return handlePdfRoute({
    entity: "FieldSprayLogReport",
    entityId: parsed.data.id,
    filename: `ilaclama-kayit-raporu-${parsed.data.id.slice(-6)}.pdf`,
    build: async (actor) => {
      const data = await getFieldSprayLogReportPdfData({
        fieldId: parsed.data.id,
        actor,
        dateFrom: parsed.data.dateFrom,
        dateTo: parsed.data.dateTo,
      });
      return renderPdfElementToBuffer(
        React.createElement(FieldSprayLogReportPdf, { data }),
      );
    },
  });
}
