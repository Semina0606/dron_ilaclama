import React from "react";
import { QuotePdf } from "@/server/pdf/pdf-documents";
import { handlePdfRoute } from "@/server/pdf/pdf-response";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";
import { getQuotePdfData } from "@/server/services/pdf-data.service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePdfRoute({
    entity: "Quote",
    entityId: id,
    filename: `teklif-${id.slice(-8)}.pdf`,
    build: async (actor) => {
      const data = await getQuotePdfData(id, actor);
      return renderPdfElementToBuffer(React.createElement(QuotePdf, { data }));
    },
  });
}
