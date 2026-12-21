import ExcelJS from "exceljs";
import { sanitizeExcelText } from "@/lib/finance-math";
import type { CustomerKvkkExportPayload } from "@/server/services/kvkk.service";

export async function buildCustomerKvkkExcelBuffer(
  payload: CustomerKvkkExportPayload,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "DROTAR";
  wb.created = new Date();

  const profileSheet = wb.addWorksheet("Müşteri Profili");
  profileSheet.addRow(["Alan", "Değer"]);
  const c = payload.customer;
  const rows: Array<[string, string]> = [
    ["Dışa Aktarım Tarihi", payload.exportedAt],
    ["Müşteri ID", c.id],
    ["Ad Soyad", c.fullName],
    ["Telefon", c.phone],
    ["E-posta", c.email ?? ""],
    ["Bölge", c.region],
    ["Etiketler", c.tags.join(", ")],
    ["Notlar", c.notes],
    ["KVKK Onay Tarihi", c.consentAt ?? ""],
    ["Hatırlatma İptali", c.reminderOptOut ? "Evet" : "Hayır"],
  ];
  for (const [k, v] of rows) {
    profileSheet.addRow([k, sanitizeExcelText(v)]);
  }

  const fieldSheet = wb.addWorksheet("Tarlalar");
  fieldSheet.addRow(["ID", "Tarla Adı", "Dönüm", "Ürün", "Konum", "Hassas Komşu"]);
  for (const f of payload.fields) {
    fieldSheet.addRow([
      f.id,
      sanitizeExcelText(f.name),
      f.areaDecare,
      sanitizeExcelText(f.cropType),
      sanitizeExcelText(f.locationText),
      sanitizeExcelText(f.sensitiveNeighborNote ?? ""),
    ]);
  }

  const opsSheet = wb.addWorksheet("Randevu ve Operasyonlar");
  opsSheet.addRow(["Tür", "ID", "Tarih", "Dönüm", "Durum", "Detay / Tutar"]);
  for (const a of payload.appointments) {
    opsSheet.addRow([
      "Randevu",
      a.id,
      a.date,
      a.estimatedDecare,
      a.status,
      sanitizeExcelText(`${a.timeSlot} · ${a.serviceType}`),
    ]);
  }
  for (const o of payload.operations) {
    opsSheet.addRow([
      "Operasyon",
      o.id,
      o.operationDate,
      o.sprayedDecare,
      o.status,
      `${o.totalAmount} TRY`,
    ]);
  }

  const finSheet = wb.addWorksheet("Finansal Kayıtlar");
  finSheet.addRow(["Tür", "ID", "Tarih", "Tutar (TRY)", "Açıklama / Vade"]);
  for (const r of payload.receivables) {
    finSheet.addRow([
      "Alacak",
      r.id,
      r.dueDate ?? r.createdAt.slice(0, 10),
      r.totalAmount,
      r.dueType,
    ]);
  }
  for (const p of payload.payments) {
    finSheet.addRow([
      "Ödeme",
      p.id,
      p.date,
      p.amount,
      sanitizeExcelText(`${p.method} · ${p.description}`),
    ]);
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
