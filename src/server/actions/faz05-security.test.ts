import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import {
  createOperationAction,
  operatorUpdateOperationAction,
} from "@/server/actions/operation.actions";
import { updatePricingSettingsAction } from "@/server/actions/pricing.actions";
import { convertQuoteToOperationAction } from "@/server/actions/quote.actions";
import { AuthError } from "@/server/dal/guards";
import { serializeOperation } from "@/server/services/operation-types";

const {
  mockRequireRole,
  mockRequireUser,
  mockLogAudit,
  mockCustomerFindFirst,
  mockFieldFindFirst,
  mockUserFindFirst,
  mockAppointmentFindFirst,
  mockPricingUpsert,
  mockOverrideFindMany,
  mockOpCreate,
  mockOpFindFirst,
  mockOpUpdate,
  mockQuoteFindFirst,
  mockQuoteUpdate,
  mockTransaction,
} = vi.hoisted(() => ({
  mockRequireRole: vi.fn(),
  mockRequireUser: vi.fn(),
  mockLogAudit: vi.fn(),
  mockCustomerFindFirst: vi.fn(),
  mockFieldFindFirst: vi.fn(),
  mockUserFindFirst: vi.fn(),
  mockAppointmentFindFirst: vi.fn(),
  mockPricingUpsert: vi.fn(),
  mockOverrideFindMany: vi.fn(),
  mockOpCreate: vi.fn(),
  mockOpFindFirst: vi.fn(),
  mockOpUpdate: vi.fn(),
  mockQuoteFindFirst: vi.fn(),
  mockQuoteUpdate: vi.fn(),
  mockTransaction: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/headers", () => ({
  headers: vi
    .fn()
    .mockResolvedValue(new Headers({ "x-forwarded-for": "198.51.100.25" })),
}));

vi.mock("@/server/dal/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dal/guards")>();
  return {
    ...actual,
    requireRole: mockRequireRole,
    requireUser: mockRequireUser,
  };
});

vi.mock("@/server/services/audit.service", () => ({
  logAudit: mockLogAudit,
}));

vi.mock("@/lib/db", () => ({
  db: {
    customer: { findFirst: mockCustomerFindFirst },
    field: { findFirst: mockFieldFindFirst },
    user: { findFirst: mockUserFindFirst },
    appointment: {
      findFirst: mockAppointmentFindFirst,
      create: vi.fn(),
      update: vi.fn(),
    },
    pricingSettings: { upsert: mockPricingUpsert },
    customerPriceOverride: { findMany: mockOverrideFindMany },
    sprayingOperation: {
      create: mockOpCreate,
      findFirst: mockOpFindFirst,
      update: mockOpUpdate,
    },
    quote: {
      findFirst: mockQuoteFindFirst,
      update: mockQuoteUpdate,
    },
    $transaction: mockTransaction,
  },
}));

describe("Faz 5 güvenlik, fiyat manipülasyonu, RBAC ve teklif dönüşüm testleri", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        sprayingOperation: {
          create: mockOpCreate,
          findFirst: mockOpFindFirst,
          update: mockOpUpdate,
        },
        quote: {
          findFirst: mockQuoteFindFirst,
          update: mockQuoteUpdate,
        },
      }),
    );
    mockRequireRole.mockImplementation(async (roles: readonly string[]) => {
      if (roles.includes("ADMIN")) {
        return {
          id: "admin-1",
          email: "admin@drotar.local",
          name: "Yönetici",
          role: "ADMIN",
        };
      }
      throw new AuthError("FORBIDDEN");
    });
  });

  it("İstemciden manipüle edilmiş totalAmount gönderilse bile yok sayılır, sunucu doğru toplamı yazar", async () => {
    mockCustomerFindFirst.mockResolvedValue({ id: "cust-1" });
    mockFieldFindFirst.mockResolvedValue({ id: "field-1" });
    mockUserFindFirst.mockResolvedValue({ id: "op-user-1" });
    mockPricingUpsert.mockResolvedValue({
      id: "ps-1",
      hourlyRate: new Prisma.Decimal("1500.00"),
      decareRate: new Prisma.Decimal("100.00"),
      vatRate: new Prisma.Decimal("20.00"),
      vatMode: "EXCLUDED",
      updatedAt: new Date("2026-06-01T00:00:00Z"),
    });
    mockOverrideFindMany.mockResolvedValue([]);

    let capturedCreateData: Record<string, unknown> | null = null;
    mockOpCreate.mockImplementation(async (args: { data: Record<string, unknown> }) => {
      capturedCreateData = args.data;
      return {
        id: "op-new-1",
        ...args.data,
        customer: { id: "cust-1", fullName: "Ali Yılmaz" },
        field: {
          id: "field-1",
          name: "Kuzey Tarla",
          cropType: "Buğday",
          sensitiveNeighborNote: null,
        },
        operator: { id: "op-user-1", name: "Operatör 1" },
        completedAt: null,
        cancelReason: null,
        createdAt: new Date("2026-06-15T10:00:00Z"),
      };
    });

    const result = await createOperationAction({
      customerId: "cust-1",
      fieldId: "field-1",
      operatorId: "op-user-1",
      operationDate: "2026-06-15",
      durationHours: "2.00",
      sprayedDecare: "50.00",
      pricingModel: "PER_DECARE",
      dueType: "ON_DELIVERY",
      chemicalSuppliedBy: "BUSINESS",
      // Saldirgan manipule edilmis toplam ve fiyat gonderiyor:
      totalAmount: "0.01",
      subtotal: "0.01",
      decareRateSnapshot: "0.01",
    });

    expect(result.ok).toBe(true);
    expect(capturedCreateData).not.toBeNull();
    // 50 * 100 = 5000 + %20 KDV (1000) = 6000.00
    expect(String(capturedCreateData?.["subtotal"])).toBe("5000");
    expect(String(capturedCreateData?.["vatAmount"])).toBe("1000");
    expect(String(capturedCreateData?.["totalAmount"])).toBe("6000");
    expect(mockLogAudit).toHaveBeenCalledTimes(1);
  });

  it("Müşteri özel fiyatı aktifse genel fiyat yerine özel fiyat snapshot'a yazılır", async () => {
    mockCustomerFindFirst.mockResolvedValue({ id: "cust-1" });
    mockFieldFindFirst.mockResolvedValue({ id: "field-1" });
    mockUserFindFirst.mockResolvedValue({ id: "op-user-1" });
    mockPricingUpsert.mockResolvedValue({
      id: "ps-1",
      hourlyRate: new Prisma.Decimal("1500.00"),
      decareRate: new Prisma.Decimal("120.00"),
      vatRate: new Prisma.Decimal("20.00"),
      vatMode: "EXCLUDED",
      updatedAt: new Date("2026-06-01T00:00:00Z"),
    });
    mockOverrideFindMany.mockResolvedValue([
      {
        id: "ovr-active",
        customerId: "cust-1",
        hourlyRate: null,
        decareRate: new Prisma.Decimal("80.00"),
        validFrom: new Date("2026-06-01T00:00:00Z"),
        validTo: new Date("2026-06-30T00:00:00Z"),
        note: "Sezon anlaşması",
        createdAt: new Date("2026-05-20T00:00:00Z"),
      },
    ]);

    let capturedData: Record<string, unknown> | null = null;
    mockOpCreate.mockImplementation(async (args: { data: Record<string, unknown> }) => {
      capturedData = args.data;
      return {
        id: "op-ovr-1",
        ...args.data,
        customer: { id: "cust-1", fullName: "Ali Yılmaz" },
        field: {
          id: "field-1",
          name: "Kuzey Tarla",
          cropType: "Buğday",
          sensitiveNeighborNote: null,
        },
        operator: { id: "op-user-1", name: "Operatör 1" },
        completedAt: null,
        cancelReason: null,
        createdAt: new Date("2026-06-15T10:00:00Z"),
      };
    });

    const result = await createOperationAction({
      customerId: "cust-1",
      fieldId: "field-1",
      operatorId: "op-user-1",
      operationDate: "2026-06-15",
      durationHours: "1.00",
      sprayedDecare: "10.00",
      pricingModel: "PER_DECARE",
      dueType: "ON_DELIVERY",
      chemicalSuppliedBy: "BUSINESS",
    });

    expect(result.ok).toBe(true);
    expect(capturedData?.["priceSource"]).toBe("CUSTOMER_OVERRIDE");
    expect(String(capturedData?.["decareRateSnapshot"])).toBe("80");
    // 10 * 80 = 800 + %20 KDV = 960
    expect(String(capturedData?.["totalAmount"])).toBe("960");
  });

  it("Negatif veya 0 saat/dönüm sunucuda Zod ile reddedilir", async () => {
    const resZeroHour = await createOperationAction({
      customerId: "cust-1",
      fieldId: "field-1",
      operatorId: "op-user-1",
      operationDate: "2026-06-15",
      durationHours: "0",
      sprayedDecare: "10",
      pricingModel: "HOURLY",
    });
    expect(resZeroHour.ok).toBe(false);
    if (!resZeroHour.ok) expect(resZeroHour.error.code).toBe("VALIDATION");

    const resNegDecare = await createOperationAction({
      customerId: "cust-1",
      fieldId: "field-1",
      operatorId: "op-user-1",
      operationDate: "2026-06-15",
      durationHours: "1",
      sprayedDecare: "-5",
      pricingModel: "PER_DECARE",
    });
    expect(resNegDecare.ok).toBe(false);
    if (!resNegDecare.ok) expect(resNegDecare.error.code).toBe("VALIDATION");
  });

  it("OPERATOR genel fiyat ayarlarını değiştiremez ve başkasının operasyonunu güncelleyemez (IDOR)", async () => {
    mockRequireRole.mockImplementation(async (roles: readonly string[]) => {
      if (!roles.includes("OPERATOR")) {
        throw new AuthError("FORBIDDEN");
      }
      return {
        id: "operator-A",
        email: "op-a@drotar.local",
        name: "Operatör A",
        role: "OPERATOR",
      };
    });

    const priceRes = await updatePricingSettingsAction({
      hourlyRate: "999",
      decareRate: "99",
      vatRate: "20",
      vatMode: "EXCLUDED",
    });
    expect(priceRes.ok).toBe(false);
    if (!priceRes.ok) expect(priceRes.error.code).toBe("FORBIDDEN");

    // Operasyon operator-B'ye atanmis -> operator-A guncelleyemez
    mockOpFindFirst.mockResolvedValue({
      id: "op-of-b",
      operatorId: "operator-B",
      status: "PLANNED",
      pricingModel: "PER_DECARE",
      billableTravel: false,
      hourlyRateSnapshot: new Prisma.Decimal("1500.00"),
      decareRateSnapshot: new Prisma.Decimal("100.00"),
      vatRateSnapshot: new Prisma.Decimal("20.00"),
      vatModeSnapshot: "EXCLUDED",
      extraFee: new Prisma.Decimal("0.00"),
      discount: new Prisma.Decimal("0.00"),
      customer: { id: "cust-1", fullName: "Ali" },
      field: {
        id: "f-1",
        name: "Tarla 1",
        cropType: "Mısır",
        sensitiveNeighborNote: null,
      },
      operator: { id: "operator-B", name: "Operatör B" },
    });

    const idorRes = await operatorUpdateOperationAction({
      id: "op-of-b",
      durationHours: "2.00",
      sprayedDecare: "20.00",
      notes: "Yetkisiz düzenleme",
    });
    expect(idorRes.ok).toBe(false);
    if (!idorRes.ok) expect(idorRes.error.code).toBe("FORBIDDEN");
  });

  it("serializeOperation OPERATOR için tüm fiyat alanlarını gizler (pricing: null)", () => {
    const dto = serializeOperation(
      {
        id: "op-1",
        organizationId: "org_default_drotar",
        customerId: "c-1",
        fieldId: "f-1",
        appointmentId: null,
        quoteId: null,
        operatorId: "op-user-1",
        operationDate: new Date("2026-06-15T00:00:00Z"),
        durationHours: new Prisma.Decimal("2.00"),
        travelHours: new Prisma.Decimal("0.50"),
        billableTravel: true,
        sprayedDecare: new Prisma.Decimal("40.00"),
        pricingModel: "HYBRID",
        hourlyRateSnapshot: new Prisma.Decimal("1500.00"),
        decareRateSnapshot: new Prisma.Decimal("120.00"),
        vatRateSnapshot: new Prisma.Decimal("20.00"),
        vatModeSnapshot: "EXCLUDED",
        priceSource: "GENERAL",
        extraFee: new Prisma.Decimal("200.00"),
        extraFeeNote: "Gece uçuşu",
        discount: new Prisma.Decimal("100.00"),
        subtotal: new Prisma.Decimal("8650.00"),
        vatAmount: new Prisma.Decimal("1730.00"),
        totalAmount: new Prisma.Decimal("10380.00"),
        dueType: "ON_DELIVERY",
        paymentDueDate: null,
        chemicalSuppliedBy: "BUSINESS",
        status: "PLANNED",
        notes: "Test",
        cancelReason: null,
        completedAt: null,
        deletedAt: null,
        createdAt: new Date("2026-06-15T10:00:00Z"),
        updatedAt: new Date("2026-06-15T10:00:00Z"),
        customer: { id: "c-1", fullName: "Ali" },
        field: {
          id: "f-1",
          name: "Tarla 1",
          cropType: "Buğday",
          sensitiveNeighborNote: "Arı kovanı var",
        },
        operator: { id: "op-user-1", name: "Operatör 1" },
      },
      false,
    );

    expect(dto.pricing).toBeNull();
    expect(dto.sensitiveNeighborNote).toBe("Arı kovanı var");
  });

  it("Teklif operasyona dönüştürüldüğünde teklifteki snapshot tutarı birebir korunur", async () => {
    mockQuoteFindFirst.mockResolvedValue({
      id: "quote-1",
      customerId: "cust-1",
      fieldId: "field-1",
      pricingModel: "PER_DECARE",
      estimatedDecare: new Prisma.Decimal("25.00"),
      estimatedDurationHours: new Prisma.Decimal("0.00"),
      estimatedTravelHours: new Prisma.Decimal("0.00"),
      billableTravel: false,
      hourlyRateSnapshot: new Prisma.Decimal("1400.00"),
      decareRateSnapshot: new Prisma.Decimal("95.00"),
      vatRateSnapshot: new Prisma.Decimal("20.00"),
      vatModeSnapshot: "EXCLUDED",
      extraFee: new Prisma.Decimal("100.00"),
      extraFeeNote: "Ulaşım",
      discount: new Prisma.Decimal("50.00"),
      subtotal: new Prisma.Decimal("2425.00"),
      vatAmount: new Prisma.Decimal("485.00"),
      totalAmount: new Prisma.Decimal("2910.00"),
      status: "SENT",
      notes: "Teklif notu",
      operation: null,
    });
    mockCustomerFindFirst.mockResolvedValue({ id: "cust-1" });
    mockFieldFindFirst.mockResolvedValue({
      id: "field-1",
      areaDecare: new Prisma.Decimal("25.00"),
    });
    mockUserFindFirst.mockResolvedValue({ id: "op-user-1" });

    let createdOpData: Record<string, unknown> | null = null;
    mockTransaction.mockImplementation(
      async (cb: (tx: unknown) => Promise<unknown>) =>
        cb({
          appointment: { create: vi.fn() },
          quote: { update: vi.fn().mockResolvedValue({ id: "quote-1" }) },
          sprayingOperation: {
            create: vi.fn().mockImplementation(
              async (args: { data: Record<string, unknown> }) => {
                createdOpData = args.data;
                return {
                  id: "op-from-quote",
                  totalAmount: args.data["totalAmount"],
                };
              },
            ),
          },
        }),
    );

    const res = await convertQuoteToOperationAction({
      quoteId: "quote-1",
      customerId: "cust-1",
      fieldId: "field-1",
      operatorId: "op-user-1",
      operationDate: "2026-07-01",
      createAppointment: false,
      dueType: "ON_DELIVERY",
      chemicalSuppliedBy: "BUSINESS",
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.totalAmount).toBe("2910.00");
    }
    expect(createdOpData?.["priceSource"]).toBe("QUOTE_SNAPSHOT");
    expect(String(createdOpData?.["totalAmount"])).toBe("2910");
  });
});
