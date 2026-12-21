import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/cron/daily/route";
import { runDailyJobs } from "@/server/jobs/daily-runner";

const mockReceivableFindMany = vi.fn();
const mockAllocationGroupBy = vi.fn();
const mockTransactionFindMany = vi.fn();
const mockSettingsUpsert = vi.fn();
const mockTemplateFindUnique = vi.fn();
const mockBizFindUnique = vi.fn();
const mockSendNotification = vi.fn();
const mockNotifyStaffInApp = vi.fn();
const mockAppointmentFindMany = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    receivable: {
      findMany: (...args: unknown[]) => mockReceivableFindMany(...args),
    },
    allocation: {
      groupBy: (...args: unknown[]) => mockAllocationGroupBy(...args),
    },
    transaction: {
      findMany: (...args: unknown[]) => mockTransactionFindMany(...args),
    },
    appointment: {
      findMany: (...args: unknown[]) => mockAppointmentFindMany(...args),
    },
    reminderSettings: {
      upsert: (...args: unknown[]) => mockSettingsUpsert(...args),
    },
    messageTemplate: {
      findUnique: (...args: unknown[]) => mockTemplateFindUnique(...args),
    },
    businessProfile: {
      findUnique: (...args: unknown[]) => mockBizFindUnique(...args),
    },
  },
}));

vi.mock("@/server/services/notification.service", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("@/server/services/notification.service")
    >();
  return {
    ...actual,
    sendNotification: (...args: unknown[]) => mockSendNotification(...args),
    checkSmsBalanceAndAlert: vi
      .fn()
      .mockResolvedValue({ checked: false, balance: null, alerted: false }),
  };
});

vi.mock("@/server/services/in-app-notification.service", () => ({
  notifyStaffInApp: (...args: unknown[]) => mockNotifyStaffInApp(...args),
}));

import { runAppointmentRemindersJob } from "@/server/jobs/appointment-reminders.job";
import { runPaymentRemindersJob } from "@/server/jobs/payment-reminders.job";

describe("FAZ 07 — Günlük Cron Güvenlik ve İzolasyon", () => {
  const originalSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "test-cron-secret-value-123456";
    mockSettingsUpsert.mockResolvedValue({
      id: "rs_1",
      paymentDaysBefore: 3,
      paymentOnDueDay: true,
      paymentDaysAfter: 3,
      appointmentDaysBefore: 1,
      smsEnabled: true,
      emailEnabled: true,
      quietHourStart: 9,
      quietHourEnd: 20,
      consecutiveFailureThreshold: 3,
      minSmsBalanceWarning: 100,
    });
    mockBizFindUnique.mockResolvedValue({
      companyName: "DROTAR",
      phone: "+905320000000",
      iban: "TR00112233",
      smsSignature: "DROTAR",
    });
    mockTemplateFindUnique.mockResolvedValue({
      subject: "{Firma} Hatırlatma",
      body: "Sayın {Ad}, {KalanTutar} ({Vade})",
      active: true,
    });
    mockAllocationGroupBy.mockResolvedValue([]);
    mockTransactionFindMany.mockResolvedValue([]);
    mockNotifyStaffInApp.mockResolvedValue(0);
    mockSendNotification.mockResolvedValue({
      logId: "log_1",
      status: "SENT",
      attempts: 1,
    });
  });

  it("geçersiz veya eksik CRON_SECRET ile /api/cron/daily 401 döner", async () => {
    const noHeader = await GET(new Request("http://localhost/api/cron/daily"));
    expect(noHeader.status).toBe(401);

    const wrongHeader = await GET(
      new Request("http://localhost/api/cron/daily", {
        headers: { authorization: "Bearer yanlis-gizli-anahtar-0000" },
      }),
    );
    expect(wrongHeader.status).toBe(401);

    process.env.CRON_SECRET = originalSecret;
  });

  it("bir görev hata fırlatınca diğer görevler durmadan çalışır", async () => {
    const thirdSpy = vi.fn().mockResolvedValue({ cleaned: 5 });
    const summary = await runDailyJobs({
      todayStr: "2026-12-15",
      now: new Date("2026-12-15T06:00:00Z"),
      jobs: [
        { name: "job1", run: async () => ({ ok: 1 }) },
        {
          name: "job2Failing",
          run: async () => {
            throw new Error("Veritabanı geçici hatası");
          },
        },
        { name: "job3", run: thirdSpy },
      ],
    });

    expect(summary.totalJobs).toBe(3);
    expect(summary.succeeded).toBe(2);
    expect(summary.failed).toBe(1);
    expect(summary.jobs.job1?.ok).toBe(true);
    expect(summary.jobs.job2Failing?.ok).toBe(false);
    expect(summary.jobs.job3?.ok).toBe(true);
    expect(thirdSpy).toHaveBeenCalledTimes(1);
  });

  it("sessiz saatte ödeme ve randevu mesajı göndermez", async () => {
    mockReceivableFindMany.mockResolvedValue([
      {
        id: "rec_1",
        customerId: "c1",
        totalAmount: "1000.00",
        dueType: "FIXED",
        dueDate: new Date(Date.UTC(2026, 11, 15)),
        customer: {
          fullName: "Ahmet",
          phone: "+905321112233",
          email: "a@test.com",
          reminderOptOut: false,
        },
        operation: {
          operationDate: new Date(Date.UTC(2026, 11, 1)),
          sprayedDecare: "20.00",
        },
      },
    ]);
    mockAppointmentFindMany.mockResolvedValue([]);

    // 04:00 UTC = 07:00 TR -> sessiz saat
    const quietNow = new Date("2026-12-15T04:00:00Z");
    const payRes = await runPaymentRemindersJob({
      todayStr: "2026-12-15",
      now: quietNow,
    });
    const apptRes = await runAppointmentRemindersJob({
      todayStr: "2026-12-15",
      now: quietNow,
    });

    expect(payRes.skippedQuietHours).toBe(true);
    expect(apptRes.skippedQuietHours).toBe(true);
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it("opt-out müşteriye ve AT_HARVEST alacağa mesaj göndermez, uygun alacağa gönderir", async () => {
    mockReceivableFindMany.mockResolvedValue([
      {
        id: "rec_optout",
        customerId: "c_optout",
        totalAmount: "1000.00",
        dueType: "FIXED",
        dueDate: new Date(Date.UTC(2026, 11, 15)),
        customer: {
          fullName: "OptOut Müşteri",
          phone: "+905321112200",
          email: "optout@test.com",
          reminderOptOut: true,
        },
        operation: {
          operationDate: new Date(Date.UTC(2026, 11, 1)),
          sprayedDecare: "10.00",
        },
      },
      {
        id: "rec_harvest",
        customerId: "c_harvest",
        totalAmount: "2000.00",
        dueType: "AT_HARVEST",
        dueDate: null,
        customer: {
          fullName: "Hasat Müşteri",
          phone: "+905321112201",
          email: "hasat@test.com",
          reminderOptOut: false,
        },
        operation: {
          operationDate: new Date(Date.UTC(2026, 11, 1)),
          sprayedDecare: "30.00",
        },
      },
      {
        id: "rec_due_today",
        customerId: "c_ok",
        totalAmount: "1500.00",
        dueType: "FIXED",
        dueDate: new Date(Date.UTC(2026, 11, 15)),
        customer: {
          fullName: "Uygun Müşteri",
          phone: "+905321112202",
          email: null,
          reminderOptOut: false,
        },
        operation: {
          operationDate: new Date(Date.UTC(2026, 11, 1)),
          sprayedDecare: "25.00",
        },
      },
    ]);

    // 07:00 UTC = 10:00 TR -> izinli saat
    const res = await runPaymentRemindersJob({
      todayStr: "2026-12-15",
      now: new Date("2026-12-15T07:00:00Z"),
    });

    expect(res.optOutSkipped).toBe(1);
    expect(res.sent).toBe(1);
    expect(mockSendNotification).toHaveBeenCalledTimes(1);
    expect(mockSendNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        receivableId: "rec_due_today",
        channel: "SMS",
        template: "PAYMENT_DUE_TODAY",
        dedupeKey: "payment_due_today_sms:rec_due_today:2026-12-15",
      }),
    );
  });
});
