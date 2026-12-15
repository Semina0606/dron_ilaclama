import { describe, expect, it } from "vitest";
import {
  computeProfitSummary,
  deriveReceivableInfo,
  planAutoAllocations,
  resolveAgingBucket,
  sanitizeExcelText,
  validateManualAllocations,
} from "@/lib/finance-math";

describe("finance-math", () => {
  it("kismi tahsilatta kalan ve PARTIAL/OVERDUE durumlarini dogru hesaplar", () => {
    const partial = deriveReceivableInfo({
      totalAmount: "10000.00",
      paidAmount: "4000.00",
      dueType: "FIXED",
      dueDate: "2026-12-20",
      todayStr: "2026-12-15",
    });
    expect(partial.remainingAmount).toBe("6000.00");
    expect(partial.status).toBe("PARTIAL");
    expect(partial.overdueDays).toBe(0);

    const overdue = deriveReceivableInfo({
      totalAmount: "10000.00",
      paidAmount: "4000.00",
      dueType: "FIXED",
      dueDate: "2026-12-01",
      todayStr: "2026-12-15",
    });
    expect(overdue.remainingAmount).toBe("6000.00");
    expect(overdue.status).toBe("OVERDUE");
    expect(overdue.overdueDays).toBe(14);
  });

  it("hasatta odeme tarihsiz ise AT_HARVEST kalir ve gecikme saymaz", () => {
    const harvest = deriveReceivableInfo({
      totalAmount: "8500.00",
      paidAmount: "0",
      dueType: "AT_HARVEST",
      dueDate: null,
      todayStr: "2026-12-15",
    });
    expect(harvest.status).toBe("AT_HARVEST");
    expect(harvest.overdueDays).toBe(0);
    expect(harvest.remainingAmount).toBe("8500.00");
  });

  it("tek odemeyle iki alacagi en eskiden yeniye kapatir ve artani avansa yazar", () => {
    const plan = planAutoAllocations("15000.00", [
      {
        id: "rec_2",
        remainingAmount: "5000.00",
        dueDate: "2026-12-20",
        createdAt: "2026-12-05T10:00:00Z",
      },
      {
        id: "rec_1",
        remainingAmount: "7000.00",
        dueDate: "2026-12-10",
        createdAt: "2026-12-01T10:00:00Z",
      },
    ]);

    expect(plan.allocations).toEqual([
      { receivableId: "rec_1", amount: "7000.00" },
      { receivableId: "rec_2", amount: "5000.00" },
    ]);
    expect(plan.allocatedTotal).toBe("12000.00");
    expect(plan.advanceAmount).toBe("3000.00");
  });

  it("manuel dagitimda kalan borctan veya odemeden fazla tutari reddeder", () => {
    const open = new Map<string, string>([
      ["rec_1", "6000.00"],
      ["rec_2", "4000.00"],
    ]);

    expect(() =>
      validateManualAllocations(
        "10000.00",
        [{ receivableId: "rec_1", amount: "6000.01" }],
        open,
      ),
    ).toThrow(/kalan borç/i);

    expect(() =>
      validateManualAllocations(
        "5000.00",
        [
          { receivableId: "rec_1", amount: "3000.00" },
          { receivableId: "rec_2", amount: "2500.00" },
        ],
        open,
      ),
    ).toThrow(/ödeme tutarını aşamaz/i);

    const valid = validateManualAllocations(
      "7000.00",
      [{ receivableId: "rec_1", amount: "6000.00" }],
      open,
    );
    expect(valid.allocatedTotal).toBe("6000.00");
    expect(valid.advanceAmount).toBe("1000.00");
  });

  it("kar ve marji Decimal ile yuvarlayarak hesaplar", () => {
    const s = computeProfitSummary("10000.00", "2500.50");
    expect(s.net).toBe("7499.50");
    expect(s.marginPercent).toBe("75.0");
  });

  it("yaslandirma dilimlerini dogru ayirir", () => {
    expect(resolveAgingBucket(0)).toBe("0-30");
    expect(resolveAgingBucket(30)).toBe("0-30");
    expect(resolveAgingBucket(31)).toBe("31-60");
    expect(resolveAgingBucket(60)).toBe("31-60");
    expect(resolveAgingBucket(61)).toBe("61-90");
    expect(resolveAgingBucket(90)).toBe("61-90");
    expect(resolveAgingBucket(91)).toBe("90+");
  });

  it("Excel formul enjeksiyonunu tek tirnak ile etkisizlestirir", () => {
    expect(sanitizeExcelText("=1+1")).toBe("'=1+1");
    expect(sanitizeExcelText("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(sanitizeExcelText("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeExcelText("-100")).toBe("'-100");
    expect(sanitizeExcelText("\t=HYPERLINK()")).toBe("'\t=HYPERLINK()");
    expect(sanitizeExcelText("\r=1+1")).toBe("'\r=1+1");
    expect(sanitizeExcelText("Normal metin")).toBe("Normal metin");
  });
});
