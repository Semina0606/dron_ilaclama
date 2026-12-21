import ExcelJS from "exceljs";
import { AppError } from "@/server/action";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeSpreadsheetText(value: string): string {
  return FORMULA_PREFIX_RE.test(value) ? `'${value}` : value;
}

export async function generateCustomerTemplateBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "DROTAR";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Müşteriler");
  sheet.columns = [
    { header: "Ad Soyad*", key: "fullName", width: 26 },
    { header: "Telefon*", key: "phone", width: 20 },
    { header: "Bölge*", key: "region", width: 22 },
    { header: "E-posta", key: "email", width: 28 },
    { header: "Etiketler", key: "tags", width: 22 },
    { header: "Notlar", key: "notes", width: 32 },
    { header: "Hatırlatma Kapalı", key: "reminderOptOut", width: 18 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.eachCell((cell) => {
    cell.numFmt = "@";
  });

  const sampleRow = sheet.addRow({
    fullName: sanitizeSpreadsheetText("Ahmet Yılmaz"),
    phone: sanitizeSpreadsheetText("0 532 111 22 33"),
    region: sanitizeSpreadsheetText("Bafra / Samsun"),
    email: sanitizeSpreadsheetText("ahmet@ornek.com"),
    tags: sanitizeSpreadsheetText("VIP, Peşin"),
    notes: sanitizeSpreadsheetText("Sabah saatleri uygun"),
    reminderOptOut: sanitizeSpreadsheetText("Hayır"),
  });
  sampleRow.eachCell((cell) => {
    cell.numFmt = "@";
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function parseCsvLines(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, "");
  const firstLine = cleaned.split(/\r?\n/, 1)[0] ?? "";
  const delimiter =
    firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";

  const rows: string[][] = [];
  let currentRow: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      currentRow.push(field.trim());
      if (currentRow.some((cell) => cell !== "")) {
        rows.push(currentRow);
      }
      currentRow = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }

  if (field !== "" || currentRow.length > 0) {
    currentRow.push(field.trim());
    if (currentRow.some((cell) => cell !== "")) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val.trim();
  if (typeof val === "number" || typeof val === "boolean") return String(val).trim();
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "object") {
    if ("text" in val && typeof val.text === "string") return val.text.trim();
    if ("result" in val && val.result !== undefined && val.result !== null) {
      return String(val.result).trim();
    }
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((r) => r.text).join("").trim();
    }
  }
  return "";
}

export async function extractRawSpreadsheetRows(
  buffer: Buffer,
  fileName: string,
): Promise<string[][]> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".csv")) {
    return parseCsvLines(buffer.toString("utf8"));
  }
  if (!lower.endsWith(".xlsx")) {
    throw new AppError(
      "VALIDATION",
      "Yalnızca .xlsx (Excel) veya .csv dosyaları desteklenir.",
    );
  }

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  } catch {
    throw new AppError(
      "VALIDATION",
      "Excel dosyası okunamadı. Lütfen şablon formatında geçerli bir .xlsx dosyası yükleyin.",
    );
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new AppError("VALIDATION", "Excel dosyasında çalışma sayfası bulunamadı.");
  }

  const rows: string[][] = [];
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    for (let col = 1; col <= 7; col += 1) {
      cells.push(cellToString(row.getCell(col).value));
    }
    if (cells.some((c) => c !== "")) {
      rows.push(cells);
    }
  });

  return rows;
}
