import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  commitCustomerImport,
  generateCustomerTemplateBuffer,
  previewCustomerImport,
  sanitizeSpreadsheetText,
} from "@/server/services/customer-import.service";

const { mockCustomerFindMany, mockTransaction } = vi.hoisted(() => ({
  mockCustomerFindMany: vi.fn(),
  mockTransaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    customer: {
      findMany: mockCustomerFindMany,
    },
    $transaction: mockTransaction,
  },
}));

describe("Müşteri Excel/CSV içe aktarma testleri", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCustomerFindMany.mockResolvedValue([]);
  });

  it("formül enjeksiyonunu tek tırnak ile nötralize eder ve geçerli şablon üretir", async () => {
    expect(sanitizeSpreadsheetText("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetText("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeSpreadsheetText("Ahmet Yılmaz")).toBe("Ahmet Yılmaz");

    const buf = await generateCustomerTemplateBuffer();
    expect(buf.byteLength).toBeGreaterThan(500);
    // PK zip magic header for .xlsx
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);
  });

  it("CSV önizlemede geçerli satırları ayırır, hatalı ve mükerrer satırları raporlar", async () => {
    mockCustomerFindMany.mockResolvedValue([{ phone: "+905321110000" }]);

    const csv = [
      "Ad Soyad*;Telefon*;Bölge*;E-posta;Etiketler;Notlar;Hatırlatma Kapalı",
      "Ali Veli;0 532 111 22 33;Bafra / Samsun;ali@ornek.com;VIP, Peşin;Not 1;Hayır",
      "A;0 532 222 33 44;Bafra;;VIP;;Hayır",
      "Mehmet Kaya;0212 111 22 33;Çarşamba;;;Sabit hat geçersiz;Hayır",
      "Ali Kopya;05321112233;Bafra;;;Dosya içi mükerrer;Hayır",
      "Sistemde Var;0532 111 00 00;Bafra;;;DB mükerrer;Evet",
    ].join("\n");

    const preview = await previewCustomerImport({
      buffer: Buffer.from(csv, "utf8"),
      fileName: "musteriler.csv",
    });

    expect(preview.totalRows).toBe(5);
    expect(preview.validRows).toHaveLength(1);
    expect(preview.validRows[0]?.phone).toBe("+905321112233");
    expect(preview.validRows[0]?.tags).toEqual(["VIP", "Peşin"]);

    expect(preview.errorRows).toHaveLength(4);
    expect(preview.duplicateInFileCount).toBe(1);
    expect(preview.duplicateInDbCount).toBe(1);
    expect(preview.errorRows.map((e) => e.rowNumber)).toEqual([3, 4, 5, 6]);
  });

  it("commitCustomerImport tüm geçerli kayıtları tek transaction içinde yazar", async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 2 });
    const findMany = vi.fn().mockResolvedValue([]);
    mockTransaction.mockImplementation(
      async (cb: (tx: { customer: { findMany: typeof findMany; createMany: typeof createMany } }) => unknown) =>
        cb({ customer: { findMany, createMany } }),
    );

    const res = await commitCustomerImport([
      {
        rowNumber: 2,
        fullName: "Ayşe Demir",
        phone: "+905331112233",
        email: null,
        region: "Bafra",
        tags: ["VIP"],
        notes: "",
        reminderOptOut: false,
      },
      {
        rowNumber: 3,
        fullName: "Hasan Çelik",
        phone: "+905341112233",
        email: "hasan@ornek.com",
        region: "Alaçam",
        tags: [],
        notes: "",
        reminderOptOut: true,
      },
    ]);

    expect(res.importedCount).toBe(2);
    expect(mockTransaction).toHaveBeenCalledTimes(1);
    expect(createMany).toHaveBeenCalledTimes(1);
  });
});
