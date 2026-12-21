import { PassThrough } from "node:stream";
import ExcelJS from "exceljs";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  formatDateTR,
  getIstanbulTodayString,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import { formatPhoneTR } from "@/lib/format";
import {
  PAYMENT_METHOD_LABELS,
  RECEIVABLE_STATUS_LABELS,
} from "@/lib/finance-constants";
import { sanitizeExcelText, toMoney } from "@/lib/finance-math";
import type { ExportExcelInput } from "@/lib/validators/finance";
import {
  getExpenseByCategory,
  getFinanceSummary,
  listReceivables,
} from "@/server/services/finance-query.service";
import {
  getCustomerBalancesMap,
  getCustomerStatement,
} from "@/server/services/finance-reports.service";

const MONEY_NUM_FMT = '#,##0.00 "₺"';
const HEADER_FILL: ExcelJS.Fill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FF052E16" },
};
const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: "FFFFFFFF" },
  size: 11,
};

function styleHeaderRow(row: ExcelJS.Row) {
  row.font = HEADER_FONT;
  row.fill = HEADER_FILL;
  row.alignment = { vertical: "middle", horizontal: "left" };
  row.height = 24;
  row.commit();
}

export async function writeFinanceReportWorkbook(
  input: ExportExcelInput,
  outputStream: PassThrough,
): Promise<void> {
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: outputStream,
    useStyles: true,
    useSharedStrings: true,
  });

  workbook.creator = "DROTAR";
  workbook.created = new Date();

  const [summary, expenseCategories, openReceivables, allCustomers, balancesMap] =
    await Promise.all([
      getFinanceSummary(input),
      getExpenseByCategory({
        startDate: input.startDate,
        endDate: input.endDate,
      }),
      listReceivables({ statusFilter: "OPEN", limit: 2000 }),
      db.customer.findMany({
        where: { deletedAt: null },
        orderBy: { fullName: "asc" },
        take: 2000,
        select: { id: true, fullName: true, phone: true },
      }),
      getCustomerBalancesMap(),
    ]);

  // 1. Sekme: Ozet Rapor
  const summarySheet = workbook.addWorksheet("Özet Rapor", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  summarySheet.columns = [
    { header: "Kalem", key: "label", width: 32 },
    { header: "Değer", key: "value", width: 22 },
  ];
  styleHeaderRow(summarySheet.getRow(1));

  const periodRow = summarySheet.addRow({
    label: "Rapor Dönemi",
    value: `${formatDateTR(input.startDate)} – ${formatDateTR(input.endDate)}`,
  });
  periodRow.commit();

  const kpiRows: Array<[string, number, string]> = [
    ["Toplam Gelir", Number(summary.income), MONEY_NUM_FMT],
    ["Toplam Gider", Number(summary.expense), MONEY_NUM_FMT],
    ["Net Kâr", Number(summary.net), MONEY_NUM_FMT],
    ["Kâr Marjı (%)", Number(summary.marginPercent) / 100, "0.0%"],
  ];
  for (const [label, val, fmt] of kpiRows) {
    const r = summarySheet.addRow({ label, value: val });
    r.getCell("value").numFmt = fmt;
    r.font = { bold: true };
    r.commit();
  }

  summarySheet.addRow({ label: "", value: "" }).commit();
  const catHead = summarySheet.addRow({
    label: "Gider Kategorisi",
    value: "Tutar",
  });
  styleHeaderRow(catHead);
  for (const item of expenseCategories) {
    const r = summarySheet.addRow({
      label: sanitizeExcelText(item.category),
      value: Number(item.amount),
    });
    r.getCell("value").numFmt = MONEY_NUM_FMT;
    r.commit();
  }
  await summarySheet.commit();

  // 2. Sekme: Gelir-Gider Detay (streaming cursor batch + SUBTOTAL(109,...))
  const detailSheet = workbook.addWorksheet("Gelir-Gider Detay", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  detailSheet.columns = [
    { header: "Tarih", key: "date", width: 14 },
    { header: "Tür", key: "type", width: 14 },
    { header: "Kategori", key: "category", width: 22 },
    { header: "Müşteri", key: "customer", width: 24 },
    { header: "Yöntem", key: "method", width: 16 },
    { header: "Açıklama", key: "description", width: 34 },
    { header: "Gelir (₺)", key: "income", width: 18 },
    { header: "Gider (₺)", key: "expense", width: 18 },
  ];
  styleHeaderRow(detailSheet.getRow(1));

  const txWhere: Prisma.TransactionWhereInput = {
    status: "POSTED",
    deletedAt: null,
    date: {
      gte: parseDateOnly(input.startDate),
      lte: parseDateOnly(input.endDate),
    },
    ...(input.type !== "ALL" ? { type: input.type } : {}),
    ...(input.category ? { category: input.category } : {}),
    ...(input.customerId ? { customerId: input.customerId } : {}),
  };

  let cursorId: string | undefined;
  let dataRowCount = 0;
  let totalIncomeDec = toMoney("0");
  let totalExpenseDec = toMoney("0");
  const BATCH_SIZE = 200;

  while (true) {
    const batch = await db.transaction.findMany({
      where: txWhere,
      orderBy: [{ date: "asc" }, { id: "asc" }],
      take: BATCH_SIZE,
      ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
      select: {
        id: true,
        date: true,
        type: true,
        category: true,
        amount: true,
        method: true,
        description: true,
        reversesId: true,
        customer: { select: { fullName: true } },
      },
    });
    if (batch.length === 0) break;

    for (const tx of batch) {
      const amt = toMoney(tx.amount.toString());
      const signed = tx.reversesId ? amt.negated() : amt;
      const incVal = tx.type === "INCOME" ? Number(signed.toFixed(2)) : 0;
      const expVal = tx.type === "EXPENSE" ? Number(signed.toFixed(2)) : 0;
      if (tx.type === "INCOME") totalIncomeDec = totalIncomeDec.plus(signed);
      else totalExpenseDec = totalExpenseDec.plus(signed);

      const row = detailSheet.addRow({
        date: formatDateTR(toDateOnlyString(tx.date)),
        type: tx.reversesId
          ? `${tx.type === "INCOME" ? "Gelir" : "Gider"} (Ters)`
          : tx.type === "INCOME"
            ? "Gelir"
            : "Gider",
        category: sanitizeExcelText(tx.category),
        customer: sanitizeExcelText(tx.customer?.fullName ?? ""),
        method: PAYMENT_METHOD_LABELS[tx.method],
        description: sanitizeExcelText(tx.description),
        income: incVal,
        expense: expVal,
      });
      row.getCell("income").numFmt = MONEY_NUM_FMT;
      row.getCell("expense").numFmt = MONEY_NUM_FMT;
      row.commit();
      dataRowCount += 1;
    }

    cursorId = batch[batch.length - 1]?.id;
    if (batch.length < BATCH_SIZE) break;
  }

  const lastDataRow = Math.max(2, dataRowCount + 1);
  detailSheet.autoFilter = `A1:H${lastDataRow}`;

  const subtotalRow = detailSheet.addRow({
    date: "TOPLAM",
    type: "",
    category: "",
    customer: "",
    method: "",
    description: "",
    income:
      dataRowCount > 0
        ? {
            formula: `SUBTOTAL(109,G2:G${lastDataRow})`,
            result: Number(totalIncomeDec.toFixed(2)),
          }
        : 0,
    expense:
      dataRowCount > 0
        ? {
            formula: `SUBTOTAL(109,H2:H${lastDataRow})`,
            result: Number(totalExpenseDec.toFixed(2)),
          }
        : 0,
  });
  subtotalRow.font = { bold: true };
  subtotalRow.getCell("income").numFmt = MONEY_NUM_FMT;
  subtotalRow.getCell("expense").numFmt = MONEY_NUM_FMT;
  subtotalRow.commit();
  await detailSheet.commit();

  // 3. Sekme: Bekleyen Alacaklar
  const recSheet = workbook.addWorksheet("Bekleyen Alacaklar", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  recSheet.columns = [
    { header: "Müşteri", key: "customer", width: 26 },
    { header: "Telefon", key: "phone", width: 18 },
    { header: "Toplam", key: "total", width: 16 },
    { header: "Ödenen", key: "paid", width: 16 },
    { header: "Kalan", key: "remaining", width: 16 },
    { header: "Vade", key: "dueDate", width: 15 },
    { header: "Durum", key: "status", width: 16 },
    { header: "Gecikme Günü", key: "overdueDays", width: 14 },
  ];
  styleHeaderRow(recSheet.getRow(1));

  for (const r of openReceivables) {
    const row = recSheet.addRow({
      customer: sanitizeExcelText(r.customerName),
      phone: sanitizeExcelText(formatPhoneTR(r.customerPhone)),
      total: Number(r.totalAmount),
      paid: Number(r.paidAmount),
      remaining: Number(r.remainingAmount),
      dueDate: r.dueDate ? formatDateTR(r.dueDate) : "Hasatta",
      status: RECEIVABLE_STATUS_LABELS[r.status],
      overdueDays: r.overdueDays,
    });
    row.getCell("phone").numFmt = "@";
    row.getCell("total").numFmt = MONEY_NUM_FMT;
    row.getCell("paid").numFmt = MONEY_NUM_FMT;
    row.getCell("remaining").numFmt = MONEY_NUM_FMT;
    row.commit();
  }
  await recSheet.commit();

  // 4. Sekme: Musteri Bakiyeleri
  const balSheet = workbook.addWorksheet("Müşteri Bakiyeleri", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  balSheet.columns = [
    { header: "Müşteri", key: "customer", width: 26 },
    { header: "Telefon", key: "phone", width: 18 },
    { header: "Toplam Alacak", key: "receivables", width: 18 },
    { header: "Toplam Ödeme", key: "payments", width: 18 },
    { header: "Bakiye", key: "balance", width: 18 },
    { header: "Durum", key: "status", width: 14 },
  ];
  styleHeaderRow(balSheet.getRow(1));

  for (const c of allCustomers) {
    const b = balancesMap.get(c.id);
    const totalRec = b ? Number(b.totalReceivables) : 0;
    const totalPay = b ? Number(b.totalPayments) : 0;
    const balNum = b ? Number(b.balance) : 0;
    const statusLabel = balNum < 0 ? "Avans" : balNum > 0 ? "Borçlu" : "Dengede";

    const row = balSheet.addRow({
      customer: sanitizeExcelText(c.fullName),
      phone: sanitizeExcelText(formatPhoneTR(c.phone)),
      receivables: totalRec,
      payments: totalPay,
      balance: balNum,
      status: statusLabel,
    });
    row.getCell("phone").numFmt = "@";
    row.getCell("receivables").numFmt = MONEY_NUM_FMT;
    row.getCell("payments").numFmt = MONEY_NUM_FMT;
    row.getCell("balance").numFmt = MONEY_NUM_FMT;
    row.commit();
  }
  await balSheet.commit();

  await workbook.commit();
}

export async function buildCustomerStatementExcelBuffer(
  customerId: string,
): Promise<{ buffer: Buffer; filename: string } | null> {
  const statement = await getCustomerStatement(customerId);
  if (!statement) return null;

  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  stream.on("data", (chunk: Buffer) => chunks.push(chunk));

  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream,
    useStyles: true,
    useSharedStrings: true,
  });

  const sheet = workbook.addWorksheet("Cari Hesap Ekstresi", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = [
    { header: "Tarih", key: "date", width: 14 },
    { header: "Hareket", key: "kind", width: 14 },
    { header: "Açıklama", key: "description", width: 38 },
    { header: "Yöntem", key: "method", width: 16 },
    { header: "Borç (₺)", key: "debit", width: 16 },
    { header: "Alacak (₺)", key: "credit", width: 16 },
    { header: "Bakiye (₺)", key: "balance", width: 18 },
  ];
  styleHeaderRow(sheet.getRow(1));

  for (const line of statement.lines) {
    const row = sheet.addRow({
      date: formatDateTR(line.date),
      kind:
        line.kind === "RECEIVABLE"
          ? "Alacak"
          : line.kind === "REVERSAL"
            ? "Ters Kayıt"
            : "Ödeme",
      description: sanitizeExcelText(line.description),
      method: line.method ? PAYMENT_METHOD_LABELS[line.method] : "—",
      debit: Number(line.debit),
      credit: Number(line.credit),
      balance: Number(line.runningBalance),
    });
    row.getCell("debit").numFmt = MONEY_NUM_FMT;
    row.getCell("credit").numFmt = MONEY_NUM_FMT;
    row.getCell("balance").numFmt = MONEY_NUM_FMT;
    row.commit();
  }
  await sheet.commit();
  await workbook.commit();

  const today = getIstanbulTodayString();
  return {
    buffer: Buffer.concat(chunks),
    filename: `DROTAR_Ekstre_${today}.xlsx`,
  };
}
