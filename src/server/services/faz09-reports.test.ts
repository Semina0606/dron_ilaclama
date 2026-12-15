import { PassThrough } from "node:stream";
import Decimal from "decimal.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildProfitabilityBreakdownRows } from "@/lib/report-math";
import { AuthError } from "@/server/dal/guards";

vi.mock("@/server/dal/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dal/guards")>();
  return {
    ...actual,
    getCurrentUser: vi.fn(),
  };
});

vi.mock("@/server/services/finance-query.service", () => ({
  getFinanceSummary: vi.fn(),
  getExpenseByCategory: vi.fn(),
  listReceivables: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    sprayingOperation: {
      findMany: vi.fn(),
      groupBy: vi.fn(),
      aggregate: vi.fn(),
    },
    allocation: { findMany: vi.fn() },
    user: { findMany: vi.fn() },
  },
}));

import { db } from "@/lib/db";
import { GET as exportReportsExcelGET } from "@/app/api/reports/export-excel/route";
import { GET as summaryReportsGET } from "@/app/api/reports/summary/route";
import { getCurrentUser } from "@/server/dal/guards";
import {
  getExpenseByCategory,
  getFinanceSummary,
  listReceivables,
} from "@/server/services/finance-query.service";
import { writeAdminReportsWorkbook } from "@/server/services/reports-excel.service";
import {
  assertReportsAdminAccess,
  getAdminReportsDashboard,
} from "@/server/services/reports.service";

const ADMIN_USER = {
  id: "admin_1",
  email: "admin@drotar.local",
  name: "Admin",
  role: "ADMIN" as const,
  mustChangePassword: false,
  twoFactorEnabled: false,
};

const OPERATOR_USER = {
  id: "op_1",
  email: "op@drotar.local",
  name: "Operatör",
  role: "OPERATOR" as const,
  mustChangePassword: false,
  twoFactorEnabled: false,
};

const CUSTOMER_USER = {
  id: "cust_u1",
  email: "cust@drotar.local",
  name: "Müşteri",
  role: "CUSTOMER" as const,
  mustChangePassword: false,
  twoFactorEnabled: false,
};

describe("FAZ 09 — Raporlar Çapraz Tutarlılık, Excel & 403 Yetkilendirme", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("kârlılık raporundaki dönem gelir/gider toplamları Faz 6 getFinanceSummary ile birebir eşleşir ve maliyet dağıtımı kuruşuna kadar tutar", async () => {
    vi.mocked(getFinanceSummary)
      .mockResolvedValueOnce({
        income: "15000.00",
        expense: "4000.00",
        net: "11000.00",
        marginPercent: "73.3",
        transactionCount: 5,
      })
      .mockResolvedValueOnce({
        income: "10000.00",
        expense: "3000.00",
        net: "7000.00",
        marginPercent: "70.0",
        transactionCount: 3,
      });

    vi.mocked(getExpenseByCategory).mockResolvedValueOnce([
      { category: "Yakıt", amount: "2500.00", numericAmount: 2500 },
      { category: "İlaç", amount: "1500.00", numericAmount: 1500 },
    ]);

    vi.mocked(db.sprayingOperation.findMany).mockResolvedValueOnce([
      {
        id: "op1",
        customerId: "c1",
        operatorId: "u1",
        droneId: "d1",
        sprayedDecare: new Decimal("100"),
        durationHours: new Decimal("2.5"),
        totalAmount: new Decimal("10000"),
        customer: { fullName: "=SUM(A1) Müşteri", region: "Çumra" },
        field: { cropType: "Buğday" },
        operator: { name: "Pilot A" },
        drone: { name: "T40" },
      },
      {
        id: "op2",
        customerId: "c2",
        operatorId: "u1",
        droneId: "d1",
        sprayedDecare: new Decimal("50"),
        durationHours: new Decimal("1.5"),
        totalAmount: new Decimal("5000"),
        customer: { fullName: "Ayşe Demir", region: "Karapınar" },
        field: { cropType: "Mısır" },
        operator: { name: "Pilot A" },
        drone: { name: "T40" },
      },
    ] as never);

    vi.mocked(db.sprayingOperation.groupBy).mockResolvedValueOnce([
      {
        operatorId: "u1",
        _count: { id: 2 },
        _sum: {
          sprayedDecare: new Decimal("150"),
          durationHours: new Decimal("4"),
          totalAmount: new Decimal("15000"),
        },
      },
    ] as never);

    vi.mocked(db.user.findMany).mockResolvedValueOnce([
      { id: "u1", name: "Pilot A" },
    ] as never);

    vi.mocked(db.sprayingOperation.aggregate).mockResolvedValueOnce({
      _count: { id: 1 },
      _sum: { sprayedDecare: new Decimal("100") },
    } as never);

    vi.mocked(listReceivables).mockResolvedValueOnce([]);
    vi.mocked(db.allocation.findMany).mockResolvedValueOnce([]);

    const report = await getAdminReportsDashboard(
      { startDate: "2026-06-01", endDate: "2026-06-30" },
      ADMIN_USER,
    );

    // Faz 6 çapraz tutarlılık
    expect(report.summary.financeIncome).toBe("15000.00");
    expect(report.summary.financeExpense).toBe("4000.00");
    expect(report.summary.financeNet).toBe("11000.00");
    expect(report.summary.financeMarginPercent).toBe("73.3");

    // Kırılım maliyetleri toplamı dönem gideriyle (4000.00) kuruşu kuruşuna eşleşir
    const allocatedSum = report.breakdowns.customer.reduce(
      (acc, r) => acc.plus(new Decimal(r.allocatedCost)),
      new Decimal(0),
    );
    expect(allocatedSum.toFixed(2)).toBe("4000.00");

    // Excel streaming çıktısı geçerli XLSX (PK zip başlığı) üretir
    const stream = new PassThrough();
    const chunks: Buffer[] = [];
    stream.on("data", (c: Buffer) => chunks.push(c));
    await writeAdminReportsWorkbook(report, stream);
    const xlsxBuf = Buffer.concat(chunks);
    expect(xlsxBuf.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(xlsxBuf.byteLength).toBeGreaterThan(1000);
  });

  it("maliyet dağıtımında 3'e bölünmeyen tutarlarda kuruş dengesini korur", () => {
    const rows = buildProfitabilityBreakdownRows(
      [
        {
          key: "a",
          label: "A",
          operationCount: 1,
          decare: new Decimal("10"),
          hours: new Decimal("1"),
          revenue: new Decimal("500"),
        },
        {
          key: "b",
          label: "B",
          operationCount: 1,
          decare: new Decimal("10"),
          hours: new Decimal("1"),
          revenue: new Decimal("400"),
        },
        {
          key: "c",
          label: "C",
          operationCount: 1,
          decare: new Decimal("10"),
          hours: new Decimal("1"),
          revenue: new Decimal("300"),
        },
      ],
      new Decimal("100.00"),
    );

    const totalCost = rows.reduce(
      (acc, r) => acc.plus(new Decimal(r.allocatedCost)),
      new Decimal(0),
    );
    expect(totalCost.toFixed(2)).toBe("100.00");
  });

  it("OPERATOR ve CUSTOMER rapor servis ve API uçlarından 403 alır", async () => {
    expect(() => assertReportsAdminAccess(OPERATOR_USER)).toThrow(AuthError);
    expect(() => assertReportsAdminAccess(CUSTOMER_USER)).toThrow(AuthError);

    vi.mocked(getCurrentUser).mockResolvedValueOnce(OPERATOR_USER);
    const opExcelRes = await exportReportsExcelGET(
      new Request(
        "http://localhost/api/reports/export-excel?startDate=2026-06-01&endDate=2026-06-30",
      ),
    );
    expect(opExcelRes.status).toBe(403);

    vi.mocked(getCurrentUser).mockResolvedValueOnce(CUSTOMER_USER);
    const custSummaryRes = await summaryReportsGET(
      new Request(
        "http://localhost/api/reports/summary?startDate=2026-06-01&endDate=2026-06-30",
      ),
    );
    expect(custSummaryRes.status).toBe(403);

    vi.mocked(getCurrentUser).mockResolvedValueOnce(null);
    const anonRes = await summaryReportsGET(
      new Request(
        "http://localhost/api/reports/summary?startDate=2026-06-01&endDate=2026-06-30",
      ),
    );
    expect(anonRes.status).toBe(401);
  });
});
