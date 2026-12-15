import fs from "node:fs";
import path from "node:path";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { shouldCachePwaRequest } from "@/lib/pwa-cache-policy";
import {
  CustomerStatementPdf,
  OperationReceiptPdf,
  PaymentReceiptPdf,
  QuotePdf,
} from "@/server/pdf/pdf-documents";
import { handlePdfRoute } from "@/server/pdf/pdf-response";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";

vi.mock("@/server/dal/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dal/guards")>();
  return {
    ...actual,
    getCurrentUser: vi.fn(),
  };
});

vi.mock("@/server/services/audit.service", () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/db", () => ({
  db: {
    customer: {
      findFirst: vi.fn(),
    },
  },
}));

import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/dal/guards";
import {
  assertCustomerOwnership,
  resolvePdfActorScope,
} from "@/server/services/pdf-data.service";

const SAMPLE_BUSINESS = {
  companyName: "DROTAR Tarım İlaçlama Şti.",
  phone: "0 532 123 45 67",
  address: "Çumra / Konya — Ğıİöüşç Mah.",
  iban: "TR120001001234567890123456",
  logoDataUri: null,
};

describe("FAZ 08 — PDF Makbuz Üretimi (Türkçe TTF) & Yetkilendirme", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("Türkçe karakterlerle 4 PDF belgesini (Operasyon, Tahsilat, Teklif, Ekstre) geçerli PDF olarak üretir", async () => {
    const fontPath = path.join(process.cwd(), "public", "fonts", "DejaVuSans.ttf");
    expect(fs.existsSync(fontPath)).toBe(true);

    const opBuf = await renderPdfElementToBuffer(
      React.createElement(OperationReceiptPdf, {
        data: {
          business: SAMPLE_BUSINESS,
          generatedAt: "15.12.2026 22:00",
          id: "op_12345678",
          operationDate: "2026-12-15",
          statusLabel: "Tamamlandı",
          customerName: "Şükrü Çiftçioğlu — Iğdır",
          customerPhone: "0 532 000 00 01",
          customerRegion: "Çumra",
          fieldName: "Büyük Buğday Tarlası",
          cropType: "Buğday",
          operatorName: "Ömer Yılmaz",
          droneName: "Agras T40",
          pricingModelLabel: "Dönüm Bazlı",
          sprayedDecare: "120.50",
          durationHours: "3.50",
          travelHours: "0.50",
          decareRate: "150.00",
          hourlyRate: "1200.00",
          extraFee: "0.00",
          extraFeeNote: "",
          discount: "0.00",
          subtotal: "18075.00",
          vatRate: "20",
          vatAmount: "3615.00",
          totalAmount: "21690.00",
          dueLabel: "İş Tesliminde",
          notes: "Rüzgâr uygundu, ş ğ ı İ ö ü ç testi.",
        },
      }),
    );
    expect(opBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(opBuf.byteLength).toBeGreaterThan(2000);

    const payBuf = await renderPdfElementToBuffer(
      React.createElement(PaymentReceiptPdf, {
        data: {
          business: SAMPLE_BUSINESS,
          generatedAt: "15.12.2026 22:00",
          id: "tx_12345678",
          date: "2026-12-15",
          customerName: "Şükrü Çiftçioğlu",
          customerPhone: "0 532 000 00 01",
          methodLabel: "Havale / EFT",
          amount: "10000.00",
          description: "Kısmi tahsilat",
          checkNo: null,
          checkDueDate: null,
          allocations: [
            {
              operationDate: "2026-12-10",
              fieldName: "Büyük Buğday Tarlası",
              allocatedAmount: "10000.00",
            },
          ],
          unallocatedAmount: "0.00",
        },
      }),
    );
    expect(payBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const quoteBuf = await renderPdfElementToBuffer(
      React.createElement(QuotePdf, {
        data: {
          business: SAMPLE_BUSINESS,
          generatedAt: "15.12.2026 22:00",
          id: "qt_12345678",
          createdDate: "2026-12-15",
          validUntil: "2026-12-30",
          statusLabel: "Gönderildi",
          recipientName: "İsmail Gökçe",
          recipientPhone: "0 533 111 22 33",
          fieldName: "Mısır Parseli",
          pricingModelLabel: "Dönüm Bazlı",
          estimatedDecare: "80.00",
          estimatedDurationHours: "2.00",
          decareRate: "150.00",
          hourlyRate: "1200.00",
          extraFee: "0.00",
          extraFeeNote: "",
          discount: "500.00",
          subtotal: "11500.00",
          vatRate: "20",
          vatAmount: "2300.00",
          totalAmount: "13800.00",
          notes: "KDV hariç birim fiyat uygulanmıştır.",
        },
      }),
    );
    expect(quoteBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const stmtBuf = await renderPdfElementToBuffer(
      React.createElement(CustomerStatementPdf, {
        data: {
          business: SAMPLE_BUSINESS,
          generatedAt: "15.12.2026 22:00",
          customerId: "cust_12345678",
          customerName: "Şükrü Çiftçioğlu",
          customerPhone: "0 532 000 00 01",
          customerRegion: "Konya",
          dateLabel: "15.12.2026",
          totalReceivables: "21690.00",
          totalPaid: "10000.00",
          netBalance: "11690.00",
          entries: [
            {
              date: "2026-12-10",
              kind: "BORÇ",
              description: "İlaçlama — Büyük Buğday Tarlası (120,50 dönüm)",
              debit: "21690.00",
              credit: null,
            },
            {
              date: "2026-12-15",
              kind: "ÖDEME",
              description: "Havale / EFT",
              debit: null,
              credit: "10000.00",
            },
          ],
        },
      }),
    );
    expect(stmtBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("başka müşterinin makbuzuna erişmeye çalışan müşteriye 403 döner (IDOR koruması)", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce({
      id: "user-cust-a",
      name: "Müşteri A",
      email: "a@example.com",
      role: "CUSTOMER",
      mustChangePassword: false,
      twoFactorEnabled: false,
    });
    vi.mocked(db.customer.findFirst).mockResolvedValueOnce({
      id: "customer-a",
    } as never);

    const response = await handlePdfRoute({
      entity: "Transaction",
      entityId: "tx-other",
      filename: "tahsilat.pdf",
      build: async (actor) => {
        const scope = await resolvePdfActorScope(actor);
        assertCustomerOwnership(scope, "customer-b");
        return Buffer.from("%PDF-1.4");
      },
    });

    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });

  it("oturumu olmayan istekte 401, OPERATOR rolünde 403 döner", async () => {
    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
    const unauth = await handlePdfRoute({
      entity: "Quote",
      entityId: "q-1",
      filename: "teklif.pdf",
      build: async () => Buffer.from("%PDF-1.4"),
    });
    expect(unauth.status).toBe(401);

    vi.mocked(getCurrentUser).mockResolvedValueOnce({
      id: "user-op",
      name: "Operatör",
      email: "op@example.com",
      role: "OPERATOR",
      mustChangePassword: false,
      twoFactorEnabled: false,
    });
    const opRes = await handlePdfRoute({
      entity: "Quote",
      entityId: "q-1",
      filename: "teklif.pdf",
      build: async (actor) => {
        await resolvePdfActorScope(actor);
        return Buffer.from("%PDF-1.4");
      },
    });
    expect(opRes.status).toBe(403);
  });
});

describe("FAZ 08 — PWA Manifest & Statik-Only Cache Politikası", () => {
  it("manifest.json geçerli DROTAR adı ve #15803D tema rengiyle mevcuttur", () => {
    const manifestPath = path.join(process.cwd(), "public", "manifest.json");
    const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as {
      short_name: string;
      theme_color: string;
      icons: Array<{ src: string }>;
    };
    expect(parsed.short_name).toBe("DROTAR");
    expect(parsed.theme_color).toBe("#15803D");
    expect(parsed.icons.length).toBeGreaterThanOrEqual(2);
  });

  it("yalnızca statik varlıkları cache'ler; oturumlu sayfalar ve API yanıtlarını ASLA cache'lemez", () => {
    // İzin verilen statik varlıklar
    expect(
      shouldCachePwaRequest({
        method: "GET",
        pathname: "/_next/static/chunks/main.js",
        sameOrigin: true,
        destination: "script",
      }),
    ).toBe(true);
    expect(
      shouldCachePwaRequest({
        method: "GET",
        pathname: "/manifest.json",
        sameOrigin: true,
      }),
    ).toBe(true);
    expect(
      shouldCachePwaRequest({
        method: "GET",
        pathname: "/icons/icon-192.png",
        sameOrigin: true,
        destination: "image",
      }),
    ).toBe(true);

    // Yasaklı oturumlu / finansal / API / yazma istekleri
    expect(
      shouldCachePwaRequest({
        method: "GET",
        pathname: "/dashboard/finance",
        sameOrigin: true,
        destination: "document",
      }),
    ).toBe(false);
    expect(
      shouldCachePwaRequest({
        method: "GET",
        pathname: "/portal/payments",
        sameOrigin: true,
        destination: "document",
      }),
    ).toBe(false);
    expect(
      shouldCachePwaRequest({
        method: "GET",
        pathname: "/api/pdf/transactions/tx123",
        sameOrigin: true,
      }),
    ).toBe(false);
    expect(
      shouldCachePwaRequest({
        method: "POST",
        pathname: "/_next/static/chunks/main.js",
        sameOrigin: true,
      }),
    ).toBe(false);
    expect(
      shouldCachePwaRequest({
        method: "GET",
        pathname: "/brand/drotar-logo.svg",
        sameOrigin: true,
        cacheControl: "no-store",
      }),
    ).toBe(false);
  });
});
