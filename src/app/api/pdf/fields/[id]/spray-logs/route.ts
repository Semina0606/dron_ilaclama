import React from "react";
import { handlePdfRoute } from "@/server/pdf/pdf-response";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";
import { FieldSprayLogReportPdf } from "@/server/pdf/spray-log-pdf";
import { getFieldSprayLogReportPdfData } from "@/server/services/spray-log-pdf.service";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const rawFrom = searchParams.get("dateFrom")?.trim() ?? "";
  const rawTo = searchParams.get("dateTo")?.trim() ?? "";
  const dateFrom = ISO_DATE_RE.test(rawFrom) ? rawFrom : undefined;
  const dateTo = ISO_DATE_RE.test(rawTo) ? rawTo : undefined;

  return handlePdfRoute({
    entity: "FieldSprayLogReport",
    entityId: id,
    filename: `ilaclama-kayit-raporu-${id.slice(-6)}.pdf`,
    build: async (actor) => {
      const data = await getFieldSprayLogReportPdfData({
        fieldId: id,
        actor,
        dateFrom,
        dateTo,
      });
      return renderPdfElementToBuffer(
        React.createElement(FieldSprayLogReportPdf, { data }),
      );
    },
  });
}
