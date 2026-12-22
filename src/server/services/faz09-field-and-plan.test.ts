import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildGoogleMapsDirectionsUrl,
  evaluateDayPlanCapacity,
  resolveCropFollowUpDays,
} from "@/lib/day-plan-utils";
import { computePreHarvestAlert } from "@/lib/spray-log-math";
import { renderPdfElementToBuffer } from "@/server/pdf/pdf-shared";
import { FieldSprayLogReportPdf } from "@/server/pdf/spray-log-pdf";
import { AuthError } from "@/server/dal/guards";

vi.mock("@/lib/db", () => ({
  db: {
    fileAsset: { findFirst: vi.fn() },
    sprayingOperation: { findFirst: vi.fn() },
    customer: { findFirst: vi.fn() },
    followUp: { findMany: vi.fn(), update: vi.fn() },
    user: { findMany: vi.fn() },
    inAppNotification: { create: vi.fn() },
  },
}));

import { db } from "@/lib/db";
import { runFollowUpRemindersJob } from "@/server/jobs/follow-up-reminders.job";
import { getSignedOperationPhotoUrl } from "@/server/services/spray-log.service";

describe("FAZ 09 — Saha Kayıtları, IDOR Fotoğraf, PDF & Rota Planlama", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("hasat öncesi bekleme uyarısını doğru hesaplar ve süresi dolunca kapatır", () => {
    const active = computePreHarvestAlert(
      "field_1",
      [
        {
          operationDate: "2026-06-01",
          productName: "Fungisit A",
          preHarvestDays: 14,
        },
      ],
      "2026-06-10",
    );
    expect(active).not.toBeNull();
    expect(active?.safeAfterDate).toBe("2026-06-15");
    expect(active?.remainingDays).toBe(5);

    const expired = computePreHarvestAlert(
      "field_1",
      [
        {
          operationDate: "2026-06-01",
          productName: "Fungisit A",
          preHarvestDays: 14,
        },
      ],
      "2026-06-15",
    );
    expect(expired).toBeNull();
  });

  it("Türkçe karakterlerle İlaçlama Kayıt Raporu PDF üretir", async () => {
    const buf = await renderPdfElementToBuffer(
      React.createElement(FieldSprayLogReportPdf, {
        data: {
          business: {
            companyName: "DROTAR İlaçlama",
            phone: "0 532 111 22 33",
            address: "Çumra / Konya",
            iban: "TR000000000000000000000000",
            logoDataUri: null,
          },
          generatedAt: "15.12.2026 22:30",
          fieldId: "fld_12345678",
          fieldName: "Güneşli Buğday Parseli",
          cropType: "Buğday",
          areaDecare: "85.50",
          customerName: "Şükrü Çiftçi",
          customerPhone: "0 533 000 00 00",
          dateRangeLabel: "01.05.2026 – 30.06.2026",
          rows: [
            {
              operationDate: "2026-06-01",
              productName: "İlaç Örnek 250 EC",
              registrationNo: "R-9912",
              dosePerDecare: "0.15",
              waterPerDecare: "2.00",
              targetPest: "Süne / Pas",
              windKmh: "9.5",
              tempC: "21.0",
              preHarvestDays: 14,
              operatorName: "Ömer Pilot",
            },
          ],
        },
      }),
    );

    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(buf.byteLength).toBeGreaterThan(2000);
  });

  it("IDOR koruması: müşteri kendi fotoğrafını görür, başkasının fotoğrafında FORBIDDEN alır", async () => {
    const mockDriver = {
      putObject: vi.fn(),
      getSignedReadUrl: vi.fn().mockResolvedValue("https://signed.example/photo.jpg"),
    };

    vi.mocked(db.fileAsset.findFirst).mockResolvedValue({
      id: "file_1",
      organizationId: "org_default_drotar",
      ownerType: "operation_photo",
      ownerId: "op_1",
      storageKey: "operation_photo/2026/06/abc.jpg",
      mime: "image/jpeg",
      size: 12000,
      tag: "AFTER",
      uploadedById: "op_user_1",
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    });

    vi.mocked(db.sprayingOperation.findFirst).mockResolvedValue({
      id: "op_1",
      operatorId: "op_user_1",
      customerId: "cust_A",
    } as never);

    // 1) Müşteri A -> kendi operasyonu -> izinli
    vi.mocked(db.customer.findFirst).mockResolvedValueOnce({
      id: "cust_A",
    } as never);
    const allowed = await getSignedOperationPhotoUrl({
      fileId: "file_1",
      actor: {
        id: "user_A",
        email: "a@test.com",
        name: "A",
        role: "CUSTOMER",
        mustChangePassword: false,
        twoFactorEnabled: false,
      },
      driver: mockDriver,
    });
    expect(allowed.url).toBe("https://signed.example/photo.jpg");

    // 2) Müşteri B -> başka müşterinin operasyonu -> FORBIDDEN
    vi.mocked(db.customer.findFirst).mockResolvedValueOnce({
      id: "cust_B",
    } as never);
    await expect(
      getSignedOperationPhotoUrl({
        fileId: "file_1",
        actor: {
          id: "user_B",
          email: "b@test.com",
          name: "B",
          role: "CUSTOMER",
          mustChangePassword: false,
          twoFactorEnabled: false,
        },
        driver: mockDriver,
      }),
    ).rejects.toThrow(AuthError);
  });

  it("vadesi gelen takip kaydında günlük cron admin bildirimi üretir", async () => {
    vi.mocked(db.followUp.findMany).mockResolvedValueOnce([
      {
        id: "fu_1",
        dueDate: new Date("2026-06-15T00:00:00Z"),
        reason: "Buğday — 15 gün sonra tekrar ilaçlama",
        customer: { fullName: "Ali Yılmaz" },
        field: { name: "Kuzey Tarla", cropType: "Buğday" },
      },
    ] as never);
    vi.mocked(db.user.findMany).mockResolvedValueOnce([
      { id: "admin_1" },
    ] as never);
    vi.mocked(db.inAppNotification.create).mockResolvedValueOnce({
      id: "notif_1",
    } as never);
    vi.mocked(db.followUp.update).mockResolvedValueOnce({ id: "fu_1" } as never);

    const res = await runFollowUpRemindersJob({
      todayStr: "2026-06-15",
      now: new Date("2026-06-15T06:00:00Z"),
    });

    expect(res.checked).toBe(1);
    expect(res.notifiedFollowUps).toBe(1);
    expect(res.notificationsCreated).toBe(1);
    expect(db.inAppNotification.create).toHaveBeenCalledTimes(1);
  });

  it("gün planında kapasite aşımını uyarır ve Google Maps rota URL'i oluşturur", () => {
    const evalRes = evaluateDayPlanCapacity({
      stops: [
        { estimatedDecare: "120", estimatedHours: "3.50" },
        { estimatedDecare: "150", estimatedHours: "4.00" },
        { estimatedDecare: "80", estimatedHours: "2.00" },
      ],
      dailyCapacity: 2,
      dailyMaxHours: "8.00",
    });

    expect(evalRes.hasWarning).toBe(true);
    expect(evalRes.exceedsStopCapacity).toBe(true);
    expect(evalRes.exceedsHourCapacity).toBe(true);
    expect(evalRes.totalDecare).toBe("350.00");
    expect(evalRes.totalEstimatedHours).toBe("9.50");

    const url = buildGoogleMapsDirectionsUrl([
      { lat: "37.870000", lng: "32.490000", locationText: "" },
      { lat: null, lng: null, locationText: "Çumra, Konya" },
    ]);
    expect(url).toBe(
      "https://www.google.com/maps/dir/37.870000%2C32.490000/%C3%87umra%2C%20Konya",
    );

    expect(
      resolveCropFollowUpDays("buğday", [{ cropType: "Buğday", days: 15 }]),
    ).toBe(15);
  });
});
