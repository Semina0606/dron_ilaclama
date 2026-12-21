import { PassThrough } from "node:stream";
import ExcelJS from "exceljs";
import { describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";

vi.mock("@/lib/db", () => ({
  db: {
    customer: {
      findMany: vi.fn(async () => [
        {
          id: "cust_1",
          fullName: "=1+1 Çiftçi",
          phone: "+905321112233",
        },
      ]),
    },
    transaction: {
      findMany: vi.fn(async () => [
        {
          id: "tx_1",
          date: new Date(Date.UTC(2026, 11, 10)),
          type: "INCOME",
          category: "İlaçlama Hizmeti",
          amount: new Prisma.Decimal("5000.00"),
          method: "BANK_TRANSFER",
          description: "@SUM(1,2) tahsilat notu",
          reversesId: null,
          customer: { fullName: "=1+1 Çiftçi" },
        },
      ]),
    },
  },
}));

vi.mock("@/server/services/finance-query.service", () => ({
  getFinanceSummary: vi.fn(async () => ({
    income: "5000.00",
    expense: "1200.00",
    net: "3800.00",
    marginPercent: "76.0",
    transactionCount: 1,
  })),
  getExpenseByCategory: vi.fn(async () => [
    { category: "Yakıt/Jeneratör", amount: "1200.00", numericAmount: 1200 },
  ]),
  listReceivables: vi.fn(async () => [
    {
      id: "rec_1",
      operationId: "op_1",
      operationDate: "2026-12-01",
      fieldName: "Kuzey Parsel",
      customerId: "cust_1",
      customerName: "=1+1 Çiftçi",
      customerPhone: "+905321112233",
      totalAmount: "10000.00",
      paidAmount: "5000.00",
      remainingAmount: "5000.00",
      dueType: "FIXED",
      dueDate: "2026-12-05",
      status: "OVERDUE",
      overdueDays: 10,
    },
  ]),
}));

vi.mock("@/server/services/finance-reports.service", () => ({
  getCustomerBalancesMap: vi.fn(async () => {
    return new Map([
      [
        "cust_1",
        {
          customerId: "cust_1",
          totalReceivables: "10000.00",
          totalPayments: "5000.00",
          balance: "5000.00",
          isAdvance: false,
        },
      ],
    ]);
  }),
  getCustomerStatement: vi.fn(async () => null),
}));

import { writeFinanceReportWorkbook } from "@/server/services/finance-excel.service";

describe("finance-excel.service 4 sekme ve formul enjeksiyonu testi", () => {
  it("4 sekmeli gecerli .xlsx uretir, SUBTOTAL sonucu yazar ve formul enjeksiyonunu metin olarak etkisizlestirir", async () => {
    const stream = new PassThrough();
    const chunks: Buffer[] = [];
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));

    await writeFinanceReportWorkbook(
      {
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        type: "ALL",
      },
      stream,
    );

    const buffer = Buffer.concat(chunks);
    expect(buffer.byteLength).toBeGreaterThan(1000);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as Parameters<typeof wb.xlsx.load>[0]);

    const sheetNames = wb.worksheets.map((ws) => ws.name);
    expect(sheetNames).toEqual([
      "Özet Rapor",
      "Gelir-Gider Detay",
      "Bekleyen Alacaklar",
      "Müşteri Bakiyeleri",
    ]);

    const detail = wb.getWorksheet("Gelir-Gider Detay")!;
    // Satir 2 kullanici metinleri formul olmamali, tek tirnak ile metin kalmali
    const customerCell = detail.getRow(2).getCell(4);
    const descCell = detail.getRow(2).getCell(6);
    expect(customerCell.type).not.toBe(ExcelJS.ValueType.Formula);
    expect(descCell.type).not.toBe(ExcelJS.ValueType.Formula);
    expect(String(customerCell.value)).toBe("'=1+1 Çiftçi");
    expect(String(descCell.value)).toBe("'@SUM(1,2) tahsilat notu");

    // Satir 3 SUBTOTAL(109,...) formulu + result degeri icermeli
    const totalIncomeCell = detail.getRow(3).getCell(7).value as {
      formula?: string;
      result?: number;
    };
    expect(totalIncomeCell.formula).toBe("SUBTOTAL(109,G2:G2)");
    expect(totalIncomeCell.result).toBe(5000);

    // Sekme 3 Bekleyen Alacaklar: telefon metin, gecikme gunu = 10
    const recSheet = wb.getWorksheet("Bekleyen Alacaklar")!;
    expect(recSheet.getRow(2).getCell(2).numFmt).toBe("@");
    expect(recSheet.getRow(2).getCell(8).value).toBe(10);
  });
});
