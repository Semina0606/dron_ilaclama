import ExcelJS from "exceljs";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCustomerFindUnique = vi.fn();
const mockCustomerUpdate = vi.fn();
const mockFieldUpdateMany = vi.fn();
const mockPortalInviteDeleteMany = vi.fn();
const mockSessionDeleteMany = vi.fn();
const mockUserUpdate = vi.fn();
const mockTransaction = vi.fn();
const mockLogAudit = vi.fn();
const mockRequireRole = vi.fn();
const mockResolveCustomerIdByUserId = vi.fn();
const mockAuditCount = vi.fn();
const mockAuditFindMany = vi.fn();
const mockUserFindMany = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    customer: {
      findUnique: (...args: unknown[]) => mockCustomerFindUnique(...args),
      update: (...args: unknown[]) => mockCustomerUpdate(...args),
    },
    field: {
      updateMany: (...args: unknown[]) => mockFieldUpdateMany(...args),
    },
    customerPortalInvite: {
      deleteMany: (...args: unknown[]) => mockPortalInviteDeleteMany(...args),
    },
    session: {
      deleteMany: (...args: unknown[]) => mockSessionDeleteMany(...args),
    },
    user: {
      update: (...args: unknown[]) => mockUserUpdate(...args),
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
    },
    auditLog: {
      count: (...args: unknown[]) => mockAuditCount(...args),
      findMany: (...args: unknown[]) => mockAuditFindMany(...args),
    },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => mockTransaction(fn),
  },
}));

vi.mock("@/server/services/audit.service", () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

vi.mock("@/server/dal/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dal/guards")>();
  return {
    ...actual,
    requireRole: (...args: unknown[]) => mockRequireRole(...args),
    resolveCustomerIdByUserId: (...args: unknown[]) =>
      mockResolveCustomerIdByUserId(...args),
  };
});

import { GET as kvkkExportGet } from "@/app/api/customers/[id]/kvkk-export/route";
import { AuthError, isMaintenanceMode } from "@/server/dal/guards";
import { listAuditLogs } from "@/server/services/audit-query.service";
import { buildCustomerKvkkExcelBuffer } from "@/server/services/kvkk-excel.service";
import {
  anonymizeCustomerRecord,
  exportCustomerKvkkData,
} from "@/server/services/kvkk.service";
import { buildSanitizedErrorPayload } from "@/server/services/monitoring.service";

describe("FAZ 10 — KVKK, Denetim Kaydı, Bakım Modu ve Hata Maskeleme", () => {
  const originalMaint = process.env.MAINTENANCE_MODE;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.MAINTENANCE_MODE = "false";
    mockCustomerFindUnique.mockResolvedValue({
      id: "cust_001",
      fullName: "=CMD|' /C calc'!A0",
      phone: "+905321234567",
      email: "ciftci@example.com",
      region: "Polatlı",
      tags: ["VIP"],
      notes: "+SUM(A1:A2)",
      reminderOptOut: false,
      consentAt: new Date("2026-01-10T09:00:00Z"),
      createdAt: new Date("2026-01-10T09:00:00Z"),
      userId: "user_portal_1",
      fields: [
        {
          id: "fld_1",
          name: "@Kuzey Tarla",
          areaDecare: "45.50",
          cropType: "Buğday",
          locationText: "Polatlı Merkez",
          lat: "39.58",
          lng: "32.14",
          sensitiveNeighborNote: "-Arı kovanı var",
        },
      ],
      appointments: [],
      operations: [],
      receivables: [
        {
          id: "rec_1",
          totalAmount: "4550.00",
          dueType: "FIXED",
          dueDate: new Date("2026-06-01T00:00:00Z"),
          createdAt: new Date("2026-05-01T00:00:00Z"),
        },
      ],
      transactions: [],
    });
  });

  afterEach(() => {
    process.env.MAINTENANCE_MODE = originalMaint;
  });

  it("KVKK Excel çıktısında formül enjeksiyon karakterlerini tek tırnak ile etkisizleştirir", async () => {
    const payload = await exportCustomerKvkkData("cust_001");
    const buf = await buildCustomerKvkkExcelBuffer(payload);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ExcelJS.Buffer);

    const profile = wb.getWorksheet("Müşteri Profili");
    expect(profile).toBeDefined();
    // Row 4 = Ad Soyad
    const nameCell = String(profile?.getRow(4).getCell(2).value ?? "");
    expect(nameCell.startsWith("'=")).toBe(true);

    const fields = wb.getWorksheet("Tarlalar");
    const fieldNameCell = String(fields?.getRow(2).getCell(2).value ?? "");
    expect(fieldNameCell.startsWith("'@")).toBe(true);
  });

  it("KVKK export endpoint: CUSTOMER başka müşterinin ID'sine erişemez (IDOR 403)", async () => {
    mockRequireRole.mockResolvedValue({
      id: "user_c1",
      email: "c1@test.com",
      role: "CUSTOMER",
    });
    mockResolveCustomerIdByUserId.mockResolvedValue("cust_own");

    const req = new NextRequest(
      "http://localhost:3000/api/customers/cust_other/kvkk-export?format=json",
    );
    const res = await kvkkExportGet(req, {
      params: Promise.resolve({ id: "cust_other" }),
    });

    expect(res.status).toBe(403);
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("KVKK export endpoint: CUSTOMER kendi verisini JSON indirebilir ve AuditLog düşer", async () => {
    mockRequireRole.mockResolvedValue({
      id: "user_c1",
      email: "c1@test.com",
      role: "CUSTOMER",
    });
    mockResolveCustomerIdByUserId.mockResolvedValue("cust_001");

    const req = new NextRequest(
      "http://localhost:3000/api/customers/cust_001/kvkk-export?format=json",
    );
    const res = await kvkkExportGet(req, {
      params: Promise.resolve({ id: "cust_001" }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "CUSTOMER_KVKK_EXPORTED",
        entity: "Customer",
        entityId: "cust_001",
      }),
    );
  });

  it("KVKK export endpoint: OPERATOR rolü 403 alır", async () => {
    mockRequireRole.mockRejectedValue(new AuthError("FORBIDDEN"));
    const req = new NextRequest(
      "http://localhost:3000/api/customers/cust_001/kvkk-export?format=json",
    );
    const res = await kvkkExportGet(req, {
      params: Promise.resolve({ id: "cust_001" }),
    });
    expect(res.status).toBe(403);
  });

  it("KVKK anonimleştirme kişisel alanları temizler, portal oturumunu kapatır, finansala dokunmaz", async () => {
    const txReceivableDelete = vi.fn();
    mockTransaction.mockImplementation(async (fn) =>
      fn({
        customer: { update: mockCustomerUpdate },
        field: { updateMany: mockFieldUpdateMany },
        customerPortalInvite: { deleteMany: mockPortalInviteDeleteMany },
        session: { deleteMany: mockSessionDeleteMany },
        user: { update: mockUserUpdate },
        receivable: { deleteMany: txReceivableDelete },
      }),
    );

    const res = await anonymizeCustomerRecord("cust_001");
    expect(res.hadPortalUser).toBe(true);
    expect(mockCustomerUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "cust_001" },
        data: expect.objectContaining({
          email: null,
          userId: null,
          reminderOptOut: true,
          tags: ["KVKK_ANONIM"],
        }),
      }),
    );
    expect(mockSessionDeleteMany).toHaveBeenCalledWith({
      where: { userId: "user_portal_1" },
    });
    expect(mockUserUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user_portal_1" },
        data: expect.objectContaining({ isActive: false }),
      }),
    );
    expect(txReceivableDelete).not.toHaveBeenCalled();
  });

  it("bakım modu bayrağı doğru okunur", () => {
    process.env.MAINTENANCE_MODE = "false";
    expect(isMaintenanceMode()).toBe(false);
    process.env.MAINTENANCE_MODE = "true";
    expect(isMaintenanceMode()).toBe(true);
  });

  it("hata izleme yükü e-posta, telefon, IBAN ve parola alanlarını maskeler", () => {
    const payload = buildSanitizedErrorPayload({
      referenceId: "DRT-ABCD1234",
      scope: "safeAction",
      error: new Error(
        "Hata: ali.veli@drotar.com +905321112233 TR330006100519786457841326",
      ),
      context: { password: "SecretPassword123", token: "tok_secret_999" },
    });

    expect(payload.error.message).not.toContain("ali.veli@drotar.com");
    expect(payload.error.message).not.toContain("+905321112233");
    expect(payload.error.message).not.toContain("TR330006100519786457841326");
    expect(payload.context).toEqual({
      password: "[REDACTED]",
      token: "[REDACTED]",
    });
  });

  it("denetim kayıtları tek toplu kullanıcı sorgusu ile sayfalı döner", async () => {
    mockAuditCount.mockResolvedValue(1);
    mockAuditFindMany
      .mockResolvedValueOnce([
        {
          id: "al_1",
          userId: "u_admin",
          action: "LOGIN_SUCCESS",
          entity: "User",
          entityId: "u_admin",
          oldData: null,
          newData: { ok: true },
          ip: "127.0.0.1",
          createdAt: new Date("2026-12-15T10:00:00Z"),
        },
      ])
      .mockResolvedValueOnce([{ action: "LOGIN_SUCCESS" }])
      .mockResolvedValueOnce([{ entity: "User" }]);
    mockUserFindMany.mockResolvedValue([
      {
        id: "u_admin",
        name: "Admin",
        email: "admin@drotar.local",
        role: "ADMIN",
      },
    ]);

    const res = await listAuditLogs({ page: 1, pageSize: 25 });
    expect(res.total).toBe(1);
    expect(res.items[0]?.userEmail).toBe("admin@drotar.local");
    expect(mockUserFindMany).toHaveBeenCalledTimes(1);
  });
});
