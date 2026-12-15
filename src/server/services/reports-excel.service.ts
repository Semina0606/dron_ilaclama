import { PassThrough } from "node:stream";
import ExcelJS from "exceljs";
import { formatDateTR } from "@/lib/date";
import { sanitizeExcelText } from "@/lib/finance-math";
import type { AdminReportsDashboardDTO } from "@/server/services/reports.service";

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

function styleHeader(row: ExcelJS.Row) {
  row.font = HEADER_FONT;
  row.fill = HEADER_FILL;
  row.height = 24;
  row.commit();
}

export async function writeAdminReportsWorkbook(
  report: AdminReportsDashboardDTO,
  outputStream: PassThrough,
): Promise<void> {
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({
    stream: outputStream,
    useStyles: true,
    useSharedStrings: true,
  });
  workbook.creator = "DROTAR";
  workbook.created = new Date();

  // 1. Ozet & Karlilik
  const summarySheet = workbook.addWorksheet("Kârlılık Özeti", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  summarySheet.columns = [
    { header: "Gösterge", key: "label", width: 32 },
    { header: "Değer", key: "value", width: 22 },
  ];
  styleHeader(summarySheet.getRow(1));

  summarySheet
    .addRow({
      label: "Rapor Dönemi",
      value: `${formatDateTR(report.range.startDate)} – ${formatDateTR(report.range.endDate)}`,
    })
    .commit();

  const kpiMoney: Array<[string, number]> = [
    ["Dönem Geliri (Tahsilat/Finans)", Number(report.summary.financeIncome)],
    ["Dönem Gideri", Number(report.summary.financeExpense)],
    ["Net Kâr", Number(report.summary.financeNet)],
    ["Tamamlanan Operasyon Cirosu", Number(report.summary.operationRevenue)],
    ["Dönüm Başına Gelir", Number(report.summary.revenuePerDecare)],
    ["Dönüm Başına Maliyet", Number(report.summary.costPerDecare)],
    ["Saat Başına Gelir", Number(report.summary.revenuePerHour)],
  ];
  for (const [label, val] of kpiMoney) {
    const r = summarySheet.addRow({ label, value: val });
    r.getCell("value").numFmt = MONEY_NUM_FMT;
    r.commit();
  }
  summarySheet
    .addRow({
      label: "Toplam İşlenen Dönüm",
      value: Number(report.summary.totalDecare),
    })
    .commit();
  summarySheet
    .addRow({
      label: "Toplam Çalışma Saati",
      value: Number(report.summary.totalHours),
    })
    .commit();
  await summarySheet.commit();

  // 2. Kirilimlar (Musteri + Bolge + Urun + Dron)
  const breakdownSheet = workbook.addWorksheet("Kârlılık Kırılımları", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  breakdownSheet.columns = [
    { header: "Kırılım", key: "dim", width: 16 },
    { header: "Ad", key: "label", width: 26 },
    { header: "Operasyon", key: "ops", width: 12 },
    { header: "Dönüm", key: "decare", width: 14 },
    { header: "Saat", key: "hours", width: 12 },
    { header: "Gelir (₺)", key: "revenue", width: 16 },
    { header: "Dağıtılan Maliyet (₺)", key: "cost", width: 18 },
    { header: "Net Kâr (₺)", key: "net", width: 16 },
    { header: "Marj (%)", key: "margin", width: 12 },
  ];
  styleHeader(breakdownSheet.getRow(1));

  const dimLabels: Array<[keyof AdminReportsDashboardDTO["breakdowns"], string]> =
    [
      ["customer", "Müşteri"],
      ["region", "Bölge"],
      ["crop", "Ürün"],
      ["drone", "Dron"],
      ["operator", "Operatör"],
    ];

  for (const [dimKey, dimLabel] of dimLabels) {
    for (const row of report.breakdowns[dimKey]) {
      const r = breakdownSheet.addRow({
        dim: dimLabel,
        label: sanitizeExcelText(row.label),
        ops: row.operationCount,
        decare: Number(row.decare),
        hours: Number(row.hours),
        revenue: Number(row.revenue),
        cost: Number(row.allocatedCost),
        net: Number(row.netProfit),
        margin: Number(row.marginPercent),
      });
      r.getCell("revenue").numFmt = MONEY_NUM_FMT;
      r.getCell("cost").numFmt = MONEY_NUM_FMT;
      r.getCell("net").numFmt = MONEY_NUM_FMT;
      r.commit();
    }
  }
  await breakdownSheet.commit();

  // 3. Operator Raporu
  const opSheet = workbook.addWorksheet("Operatör Raporu", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  opSheet.columns = [
    { header: "Operatör", key: "name", width: 26 },
    { header: "Operasyon Sayısı", key: "ops", width: 16 },
    { header: "İşlenen Dönüm", key: "decare", width: 16 },
    { header: "Çalışılan Saat", key: "hours", width: 16 },
    { header: "Oluşturulan Ciro (₺)", key: "revenue", width: 18 },
    { header: "Saat Başı Gelir (₺)", key: "rph", width: 18 },
  ];
  styleHeader(opSheet.getRow(1));

  for (const op of report.operators) {
    const r = opSheet.addRow({
      name: sanitizeExcelText(op.operatorName),
      ops: op.operationCount,
      decare: Number(op.totalDecare),
      hours: Number(op.totalHours),
      revenue: Number(op.totalRevenue),
      rph: Number(op.revenuePerHour),
    });
    r.getCell("revenue").numFmt = MONEY_NUM_FMT;
    r.getCell("rph").numFmt = MONEY_NUM_FMT;
    r.commit();
  }
  await opSheet.commit();

  // 4. Musteri Analizi
  const custSheet = workbook.addWorksheet("Müşteri Analizi", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  custSheet.columns = [
    { header: "Müşteri", key: "name", width: 26 },
    { header: "Bölge", key: "region", width: 18 },
    { header: "Ciro (₺)", key: "turnover", width: 16 },
    { header: "Ort. Ödeme Süresi (Gün)", key: "avgDays", width: 22 },
    { header: "Geciken Tutar (₺)", key: "overdue", width: 18 },
    { header: "Toplam Açık Alacak (₺)", key: "open", width: 20 },
  ];
  styleHeader(custSheet.getRow(1));

  const mergedCustomers = new Map(
    [...report.bestCustomers, ...report.riskyCustomers].map((c) => [
      c.customerId,
      c,
    ]),
  );
  for (const c of mergedCustomers.values()) {
    const r = custSheet.addRow({
      name: sanitizeExcelText(c.customerName),
      region: sanitizeExcelText(c.region),
      turnover: Number(c.totalTurnover),
      avgDays: c.avgPaymentDays ?? "—",
      overdue: Number(c.overdueAmount),
      open: Number(c.openAmount),
    });
    r.getCell("turnover").numFmt = MONEY_NUM_FMT;
    r.getCell("overdue").numFmt = MONEY_NUM_FMT;
    r.getCell("open").numFmt = MONEY_NUM_FMT;
    r.commit();
  }
  await custSheet.commit();

  await workbook.commit();
}
