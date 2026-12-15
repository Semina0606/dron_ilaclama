import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import {
  buildNotificationDedupeKey,
  buildWhatsAppUrl,
  calculateSmsMetrics,
  findUnknownTemplateVariables,
  isAppointmentInReminderWindow,
  isWithinAllowedSendHours,
  maskRecipient,
  matchPaymentReminderTemplate,
  renderMessageTemplate,
} from "@/lib/notification-templates";
import { updateMessageTemplateSchema } from "@/lib/validators/notifications";
import {
  setNotificationProvidersForTests,
  verifySmsWebhookSignature,
} from "@/server/services/notification-providers";

const mockNotificationCreate = vi.fn();
const mockNotificationUpdate = vi.fn();
const mockNotificationFindMany = vi.fn();
const mockSettingsUpsert = vi.fn();
const mockUserFindMany = vi.fn();
const mockInAppCreate = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    notificationLog: {
      create: (...args: unknown[]) => mockNotificationCreate(...args),
      update: (...args: unknown[]) => mockNotificationUpdate(...args),
      findMany: (...args: unknown[]) => mockNotificationFindMany(...args),
    },
    reminderSettings: {
      upsert: (...args: unknown[]) => mockSettingsUpsert(...args),
    },
    user: {
      findMany: (...args: unknown[]) => mockUserFindMany(...args),
    },
    inAppNotification: {
      create: (...args: unknown[]) => mockInAppCreate(...args),
    },
  },
}));

import {
  sendNotification,
  sendWithExponentialBackoff,
} from "@/server/services/notification.service";

describe("FAZ 07 — Şablon Whitelist, SMS Sayacı ve Tarih Penceresi", () => {
  it("yalnızca izinli 7 değişkeni kabul eder, bilinmeyen değişkeni reddeder", () => {
    expect(
      findUnknownTemplateVariables(
        "Sayın {Ad}, {Tarih} ({Dönüm}) {KalanTutar} vade {Vade} - {Firma} {Telefon}",
      ),
    ).toEqual([]);

    expect(
      findUnknownTemplateVariables("Merhaba {Ad}, gizli {Sifre} ve {IBAN_RAW}"),
    ).toEqual(["Sifre", "IBAN_RAW"]);

    const invalid = updateMessageTemplateSchema.safeParse({
      key: "PAYMENT_DUE_SOON",
      channel: "SMS",
      body: "Sayın {Ad}, {BilinmeyenAlan} tutarınız var.",
      active: true,
    });
    expect(invalid.success).toBe(false);

    const valid = updateMessageTemplateSchema.safeParse({
      key: "PAYMENT_DUE_SOON",
      channel: "SMS",
      body: "Sayın {Ad}, {KalanTutar} ödemenizin vadesi {Vade}. {Firma}",
      active: true,
    });
    expect(valid.success).toBe(true);
  });

  it("BusinessProfile IBAN ve SMS imzasını şablona ekler", () => {
    const rendered = renderMessageTemplate(
      "Sayın {Ad}, kalan tutar {KalanTutar}. {Firma}",
      { Ad: "Ali", KalanTutar: "1.250,00 ₺", Firma: "DROTAR" },
      {
        paymentIban: "TR120001000200030004000506",
        smsSignature: "DROTAR",
        includePaymentInfo: true,
      },
    );
    expect(rendered).toContain("IBAN: TR120001000200030004000506");
    expect(rendered).toContain("Ali");
    expect(rendered).toContain("1.250,00 ₺");
  });

  it("SMS karakter ve segment sayacını Türkçe UCS-2 etkisine göre doğru hesaplar", () => {
    const gsm = calculateSmsMetrics("Merhaba Dunya 123");
    expect(gsm.encoding).toBe("GSM-7");
    expect(gsm.segments).toBe(1);
    expect(gsm.hasTurkishUnicode).toBe(false);

    const trText = "Sayın Müşteri, ilaçlama ödemenizin vadesi yaklaşmıştır. ".repeat(
      2,
    );
    const ucs2 = calculateSmsMetrics(trText);
    expect(ucs2.encoding).toBe("UCS-2");
    expect(ucs2.hasTurkishUnicode).toBe(true);
    expect(ucs2.segments).toBe(2);
  });

  it("ödeme hatırlatma tarih penceresini ve AT_HARVEST istisnasını doğru uygular", () => {
    const rules = {
      paymentDaysBefore: 3,
      paymentOnDueDay: true,
      paymentDaysAfter: 3,
    };

    expect(
      matchPaymentReminderTemplate({
        dueType: "FIXED",
        dueDate: "2026-12-18",
        remainingAmount: "500.00",
        todayStr: "2026-12-15",
        rules,
      }),
    ).toBe("PAYMENT_DUE_SOON");

    expect(
      matchPaymentReminderTemplate({
        dueType: "FIXED",
        dueDate: "2026-12-15",
        remainingAmount: "500.00",
        todayStr: "2026-12-15",
        rules,
      }),
    ).toBe("PAYMENT_DUE_TODAY");

    expect(
      matchPaymentReminderTemplate({
        dueType: "FIXED",
        dueDate: "2026-12-12",
        remainingAmount: "500.00",
        todayStr: "2026-12-15",
        rules,
      }),
    ).toBe("PAYMENT_OVERDUE");

    // Pencere dışı (2 gün önce)
    expect(
      matchPaymentReminderTemplate({
        dueType: "FIXED",
        dueDate: "2026-12-17",
        remainingAmount: "500.00",
        todayStr: "2026-12-15",
        rules,
      }),
    ).toBeNull();

    // AT_HARVEST alacağa asla otomatik mesaj gitmez
    expect(
      matchPaymentReminderTemplate({
        dueType: "AT_HARVEST",
        dueDate: "2026-12-15",
        remainingAmount: "1500.00",
        todayStr: "2026-12-15",
        rules,
      }),
    ).toBeNull();

    // Ödenmiş alacağa gitmez
    expect(
      matchPaymentReminderTemplate({
        dueType: "FIXED",
        dueDate: "2026-12-15",
        remainingAmount: "0.00",
        todayStr: "2026-12-15",
        rules,
      }),
    ).toBeNull();
  });

  it("randevu hatırlatma penceresini yalnızca APPROVED randevular için eşleştirir", () => {
    expect(
      isAppointmentInReminderWindow({
        appointmentDate: "2026-12-16",
        status: "APPROVED",
        todayStr: "2026-12-15",
        appointmentDaysBefore: 1,
      }),
    ).toBe(true);

    expect(
      isAppointmentInReminderWindow({
        appointmentDate: "2026-12-16",
        status: "PENDING",
        todayStr: "2026-12-15",
        appointmentDaysBefore: 1,
      }),
    ).toBe(false);
  });

  it("sessiz saat kontrolünü Europe/Istanbul saatine göre uygular (09:00–20:00)", () => {
    // 06:00 UTC = 09:00 TR -> izinli
    expect(
      isWithinAllowedSendHours(new Date("2026-12-15T06:00:00Z"), 9, 20),
    ).toBe(true);
    // 05:30 UTC = 08:30 TR -> sessiz saat
    expect(
      isWithinAllowedSendHours(new Date("2026-12-15T05:30:00Z"), 9, 20),
    ).toBe(false);
    // 17:00 UTC = 20:00 TR -> sessiz saat
    expect(
      isWithinAllowedSendHours(new Date("2026-12-15T17:00:00Z"), 9, 20),
    ).toBe(false);
  });

  it("WhatsApp linkini ve alıcı maskelemesini doğru üretir", () => {
    expect(buildWhatsAppUrl("+905321234567", "Merhaba Ali")).toBe(
      "https://wa.me/905321234567?text=Merhaba%20Ali",
    );
    expect(maskRecipient("SMS", "+905321234567")).toBe("9053***4567");
    expect(maskRecipient("EMAIL", "ahmet@example.com")).toBe(
      "ah***@example.com",
    );
  });
});

describe("FAZ 07 — Dedupe, Üstel Geri Çekilme ve Webhook İmza Doğrulama", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setNotificationProvidersForTests({ sms: null, email: null });
  });

  it("üstel geri çekilme ile en çok 3 deneme yapar", async () => {
    const delays: number[] = [];
    let calls = 0;
    const res = await sendWithExponentialBackoff(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error("Geçici hata");
        return "ok";
      },
      {
        maxAttempts: 3,
        baseDelayMs: 100,
        sleepFn: async (ms) => {
          delays.push(ms);
        },
      },
    );

    expect(res).toEqual({ ok: true, value: "ok", attempts: 3 });
    expect(delays).toEqual([100, 200]);
  });

  it("DB unique dedupeKey çakışmasında ikinci mesajı göndermez (DUPLICATE)", async () => {
    const sendSmsSpy = vi.fn().mockResolvedValue({ providerRef: "ref-1" });
    setNotificationProvidersForTests({
      sms: { name: "mock", sendSms: sendSmsSpy },
    });

    const p2002 = new Prisma.PrismaClientKnownRequestError("Unique failed", {
      code: "P2002",
      clientVersion: "7.10.1",
    });
    mockNotificationCreate.mockRejectedValueOnce(p2002);

    const res = await sendNotification({
      customerId: "cust_1",
      receivableId: "rec_1",
      channel: "SMS",
      template: "PAYMENT_DUE_TODAY",
      recipient: "+905321112233",
      message: "Test",
      dedupeKey: buildNotificationDedupeKey(
        "payment_due_today_sms",
        "rec_1",
        "2026-12-15",
      ),
      sleepFn: async () => undefined,
    });

    expect(res.status).toBe("DUPLICATE");
    expect(sendSmsSpy).not.toHaveBeenCalled();
  });

  it("SMS teslim raporu webhook HMAC-SHA256 imzasını doğrular", () => {
    const secret = "super-secret-webhook-key-1234";
    const payload = JSON.stringify({
      providerRef: "netgsm-1",
      deliveryStatus: "DELIVERED",
    });
    const validSig = crypto
      .createHmac("sha256", secret)
      .update(payload, "utf8")
      .digest("hex");

    expect(verifySmsWebhookSignature(payload, validSig, secret)).toBe(true);
    expect(
      verifySmsWebhookSignature(payload, `sha256=${validSig}`, secret),
    ).toBe(true);
    expect(verifySmsWebhookSignature(payload, "wrong-sig", secret)).toBe(false);
    expect(verifySmsWebhookSignature(payload, validSig, "short")).toBe(false);
  });
});
