import { db } from "@/lib/db";
import { normalizePhoneTR } from "@/lib/format";
import { CUSTOMER_TAGS, type CustomerTag } from "@/lib/validators/customer";
import { AppError } from "@/server/action";
import { extractRawSpreadsheetRows } from "@/server/services/customer-import-parser";

export {
  generateCustomerTemplateBuffer,
  sanitizeSpreadsheetText,
} from "@/server/services/customer-import-parser";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;

export interface ParsedImportCustomerRow {
  rowNumber: number;
  fullName: string;
  phone: string;
  email: string | null;
  region: string;
  tags: CustomerTag[];
  notes: string;
  reminderOptOut: boolean;
}

export interface ImportRowError {
  rowNumber: number;
  fullName: string;
  phone: string;
  errors: string[];
}

export interface CustomerImportPreview {
  totalRows: number;
  validRows: ParsedImportCustomerRow[];
  errorRows: ImportRowError[];
  duplicateInFileCount: number;
  duplicateInDbCount: number;
}

function parseTagsCell(raw: string): { tags: CustomerTag[]; invalid: string[] } {
  if (!raw.trim()) return { tags: [], invalid: [] };
  const parts = raw
    .split(/[,;|]/)
    .map((p) => p.trim())
    .filter(Boolean);

  const validSet = new Set<CustomerTag>();
  const invalid: string[] = [];
  const lookup = new Map<string, CustomerTag>(
    CUSTOMER_TAGS.map((t) => [t.toLocaleLowerCase("tr-TR"), t]),
  );

  for (const part of parts) {
    const matched = lookup.get(part.toLocaleLowerCase("tr-TR"));
    if (matched) {
      validSet.add(matched);
    } else {
      invalid.push(part);
    }
  }

  return { tags: Array.from(validSet), invalid };
}

export async function previewCustomerImport(params: {
  buffer: Buffer;
  fileName: string;
}): Promise<CustomerImportPreview> {
  if (params.buffer.byteLength === 0) {
    throw new AppError("VALIDATION", "Yüklenen dosya boş.");
  }
  if (params.buffer.byteLength > MAX_IMPORT_BYTES) {
    throw new AppError("VALIDATION", "Dosya boyutu en fazla 5 MB olabilir.");
  }

  const allRows = await extractRawSpreadsheetRows(params.buffer, params.fileName);
  if (allRows.length <= 1) {
    throw new AppError(
      "VALIDATION",
      "Dosyada başlık satırı dışında aktarılacak müşteri kaydı bulunamadı.",
    );
  }

  const dataRows = allRows.slice(1);
  if (dataRows.length > MAX_IMPORT_ROWS) {
    throw new AppError(
      "VALIDATION",
      `Tek seferde en fazla ${MAX_IMPORT_ROWS} satır aktarılabilir.`,
    );
  }

  const candidatePhones: string[] = [];
  for (const row of dataRows) {
    const normalized = normalizePhoneTR(row[1] ?? "");
    if (normalized) candidatePhones.push(normalized);
  }

  const existingDbRows =
    candidatePhones.length > 0
      ? await db.customer.findMany({
          where: { phone: { in: Array.from(new Set(candidatePhones)) }, deletedAt: null },
          select: { phone: true },
        })
      : [];
  const existingPhoneSet = new Set(existingDbRows.map((r) => r.phone));
  const seenInFile = new Set<string>();

  const validRows: ParsedImportCustomerRow[] = [];
  const errorRows: ImportRowError[] = [];
  let duplicateInFileCount = 0;
  let duplicateInDbCount = 0;

  dataRows.forEach((cols, index) => {
    const rowNumber = index + 2;
    const fullName = (cols[0] ?? "").trim();
    const rawPhone = (cols[1] ?? "").trim();
    const region = (cols[2] ?? "").trim();
    const rawEmail = (cols[3] ?? "").trim().toLowerCase();
    const rawTags = (cols[4] ?? "").trim();
    const notes = (cols[5] ?? "").trim().slice(0, 1000);
    const rawOptOut = (cols[6] ?? "").trim().toLocaleLowerCase("tr-TR");

    const errors: string[] = [];

    if (fullName.length < 2 || fullName.length > 120) {
      errors.push("Ad Soyad 2-120 karakter olmalıdır.");
    }

    const phone = normalizePhoneTR(rawPhone);
    if (!phone) {
      errors.push("Geçersiz Türkiye cep telefonu.");
    } else if (seenInFile.has(phone)) {
      duplicateInFileCount += 1;
      errors.push("Dosya içinde mükerrer telefon numarası.");
    } else if (existingPhoneSet.has(phone)) {
      duplicateInDbCount += 1;
      errors.push("Bu telefon numarası sistemde zaten kayıtlı.");
    }

    if (region.length < 2 || region.length > 120) {
      errors.push("Bölge en az 2 karakter olmalıdır.");
    }

    let email: string | null = null;
    if (rawEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || rawEmail.length > 160) {
        errors.push("Geçersiz e-posta adresi.");
      } else {
        email = rawEmail;
      }
    }

    const { tags, invalid } = parseTagsCell(rawTags);
    if (invalid.length > 0) {
      errors.push(
        `Geçersiz etiket (${invalid.join(", ")}). İzin verilenler: VIP, Peşin, Geç Öder.`,
      );
    }

    const reminderOptOut =
      rawOptOut === "evet" || rawOptOut === "true" || rawOptOut === "1";

    if (errors.length > 0 || !phone) {
      errorRows.push({
        rowNumber,
        fullName,
        phone: rawPhone,
        errors,
      });
      return;
    }

    seenInFile.add(phone);
    validRows.push({
      rowNumber,
      fullName,
      phone,
      email,
      region,
      tags,
      notes,
      reminderOptOut,
    });
  });

  return {
    totalRows: dataRows.length,
    validRows,
    errorRows,
    duplicateInFileCount,
    duplicateInDbCount,
  };
}

export async function commitCustomerImport(
  rows: ParsedImportCustomerRow[],
): Promise<{ importedCount: number }> {
  if (rows.length === 0) {
    throw new AppError("VALIDATION", "İçe aktarılacak geçerli kayıt yok.");
  }
  if (rows.length > MAX_IMPORT_ROWS) {
    throw new AppError(
      "VALIDATION",
      `Tek seferde en fazla ${MAX_IMPORT_ROWS} satır aktarılabilir.`,
    );
  }

  const phones = rows.map((r) => r.phone);
  if (new Set(phones).size !== phones.length) {
    throw new AppError("CONFLICT", "Aktarım listesinde mükerrer telefon numarası var.");
  }

  return db.$transaction(async (tx) => {
    const existing = await tx.customer.findMany({
      where: { phone: { in: phones }, deletedAt: null },
      select: { phone: true },
    });
    if (existing.length > 0) {
      throw new AppError(
        "CONFLICT",
        `${existing.length} telefon numarası sistemde zaten kayıtlı. Lütfen dosyayı yeniden önizleyin.`,
      );
    }

    const now = new Date();
    const result = await tx.customer.createMany({
      data: rows.map((row) => ({
        fullName: row.fullName,
        phone: row.phone,
        email: row.email,
        region: row.region,
        tags: row.tags,
        notes: row.notes,
        reminderOptOut: row.reminderOptOut,
        consentAt: now,
      })),
    });

    return { importedCount: result.count };
  });
}
