import React from "react";
import { CustomerStatementPdf } from "@/server/pdf/pdf-documents";
import { handlePdfRoute } from "@/server/pdf/pdf-response";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";
import { getCustomerStatementPdfData } from "@/server/services/pdf-data.service";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return handlePdfRoute({
    entity: "Customer",
    entityId: id,
    filename: `musteri-ekstresi-${id.slice(-8)}.pdf`,
    build: async (actor) => {
      const data = await getCustomerStatementPdfData(id, actor);
      return renderPdfElementToBuffer(
        React.createElement(CustomerStatementPdf, { data }),
      );
    },
  });
}
