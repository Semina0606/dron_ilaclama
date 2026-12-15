import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { canCustomerModifyAppointment, getIstanbulTodayString } from "@/lib/date";
import { buildAppointmentIcs } from "@/lib/ics";
import {
  assertDateAndCapacityInTx,
  runWithCapacityLock,
} from "@/server/services/appointment-capacity.service";

const { mockTransaction } = vi.hoisted(() => ({
  mockTransaction: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mockTransaction,
  },
}));

function buildFutureDateStr(daysAhead: number): string {
  const today = getIstanbulTodayString();
  const [y, m, d] = today.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + daysAhead));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

describe("Randevu kapasite, çakışma, iptal kuralı ve .ics testleri", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("kapalı günde (BlockedDate) randevuyu engeller", async () => {
    const fakeTx = {
      businessProfile: {
        findUnique: vi.fn().mockResolvedValue({
          dailyCapacity: 5,
          slotCapacity: 2,
          closedDays: [],
        }),
      },
      blockedDate: {
        findUnique: vi.fn().mockResolvedValue({ reason: "Dron bakımı" }),
      },
      appointment: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      assertDateAndCapacityInTx(fakeTx, {
        dateStr: buildFutureDateStr(5),
        timeSlot: "MORNING",
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("Dron bakımı"),
    });
  });

  it("dilim kapasitesi veya günlük kapasite doluysa randevuyu engeller", async () => {
    const futureDate = buildFutureDateStr(6);
    const slotFullTx = {
      businessProfile: {
        findUnique: vi.fn().mockResolvedValue({
          dailyCapacity: 4,
          slotCapacity: 1,
          closedDays: [],
        }),
      },
      blockedDate: { findUnique: vi.fn().mockResolvedValue(null) },
      appointment: {
        findMany: vi.fn().mockResolvedValue([{ id: "a1", timeSlot: "MORNING" }]),
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      assertDateAndCapacityInTx(slotFullTx, {
        dateStr: futureDate,
        timeSlot: "MORNING",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // Farkli dilimde (NOON) kapasite uygundur
    await expect(
      assertDateAndCapacityInTx(slotFullTx, {
        dateStr: futureDate,
        timeSlot: "NOON",
      }),
    ).resolves.toBeInstanceOf(Date);
  });

  it("eşzamanlı iki istekte P2034 Serializable çakışmasını CONFLICT hatasına çevirir", async () => {
    const p2034 = new Prisma.PrismaClientKnownRequestError(
      "Transaction failed due to a write conflict or a deadlock",
      { code: "P2034", clientVersion: "7.10.1" },
    );

    mockTransaction
      .mockResolvedValueOnce({ id: "appt_1" })
      .mockRejectedValueOnce(p2034);

    const [first, second] = await Promise.allSettled([
      runWithCapacityLock(async () => ({ id: "appt_1" })),
      runWithCapacityLock(async () => ({ id: "appt_2" })),
    ]);

    expect(first.status).toBe("fulfilled");
    expect(second.status).toBe("rejected");
    if (second.status === "rejected") {
      expect(second.reason).toMatchObject({ code: "CONFLICT" });
    }
  });

  it("iptal/erteleme saat kuralını Europe/Istanbul başlangıcına göre uygular", () => {
    // 2027-06-15 MORNING = 07:00 TR = 04:00 UTC
    const allowedNow = new Date("2027-06-14T03:30:00Z"); // 24.5 saat once
    const blockedNow = new Date("2027-06-14T05:00:00Z"); // 23 saat once

    expect(
      canCustomerModifyAppointment({
        date: "2027-06-15",
        timeSlot: "MORNING",
        cutoffHours: 24,
        now: allowedNow,
      }),
    ).toBe(true);

    expect(
      canCustomerModifyAppointment({
        date: "2027-06-15",
        timeSlot: "MORNING",
        cutoffHours: 24,
        now: blockedNow,
      }),
    ).toBe(false);
  });

  it("onaylı randevu için geçerli RFC 5545 .ics içeriği üretir", () => {
    const ics = buildAppointmentIcs(
      {
        id: "appt_42",
        date: "2027-05-20",
        timeSlot: "MORNING",
        customerName: "Ahmet Şahin",
        serviceType: "Dron İlaçlama",
        estimatedDecare: "55.00",
        fieldName: "Ova Parsel 3",
        location: "Bafra, Samsun",
        companyName: "DROTAR",
      },
      new Date("2027-05-01T10:00:00Z"),
    );

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("UID:appointment-appt_42@drotar.local");
    // 07:00-11:00 TR (UTC+3) -> 04:00-08:00 UTC
    expect(ics).toContain("DTSTART:20270520T040000Z");
    expect(ics).toContain("DTEND:20270520T080000Z");
    expect(ics).toContain("SUMMARY:DROTAR — Dron İlaçlama (Ahmet Şahin)");
    expect(ics).toContain("LOCATION:Bafra\\, Samsun");
    expect(ics).toContain("END:VCALENDAR");
  });
});
