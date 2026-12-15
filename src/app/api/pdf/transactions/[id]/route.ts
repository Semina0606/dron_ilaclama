import React from "react";
import { PaymentReceiptPdf } from "@/server/pdf/pdf-documents";
import { handlePdfRoute } from "@/server/pdf/pdf-response";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";
import { getPaymentReceiptPdfData } from "@/server/services/pdf-data.service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePdfRoute({
    entity: "Transaction",
    entityId: id,
    filename: `tahsilat-makbuzu-${id.slice(-8)}.pdf`,
    build: async (actor) => {
      const data = await getPaymentReceiptPdfData(id, actor);
      return renderPdfElementToBuffer(
        React.createElement(PaymentReceiptPdf, { data }),
      );
    },
  });
}
