import React from "react";
import { OperationReceiptPdf } from "@/server/pdf/pdf-documents";
import { handlePdfRoute } from "@/server/pdf/pdf-response";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";
import { getOperationReceiptPdfData } from "@/server/services/pdf-data.service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePdfRoute({
    entity: "SprayingOperation",
    entityId: id,
    filename: `operasyon-makbuzu-${id.slice(-8)}.pdf`,
    build: async (actor) => {
      const data = await getOperationReceiptPdfData(id, actor);
      return renderPdfElementToBuffer(
        React.createElement(OperationReceiptPdf, { data }),
      );
    },
  });
}
