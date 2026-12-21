import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildForecastFromOpenMeteoPayload,
  buildWeatherGridKey,
  evaluateFlightSuitability,
  OPEN_METEO_ATTRIBUTION,
  resolveFallbackCoordinates,
} from "@/lib/weather";
import { evaluateDroneMaintenanceAlert } from "@/server/services/fleet.service";
import {
  computeNextStockBalance,
  reverseOperationStockMovementsInTx,
} from "@/server/services/stock.service";

vi.mock("@/lib/db", () => ({
  db: {
    weatherCache: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    businessProfile: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));

import { db } from "@/lib/db";
import { getWeatherForecastForCoords } from "@/server/services/weather.service";

const SAMPLE_OPEN_METEO = {
  hourly: {
    time: [
      "2026-06-10T08:00",
      "2026-06-10T09:00",
      "2026-06-10T10:00",
      "2026-06-11T09:00",
    ],
    temperature_2m: [22.5, 24.0, 26.2, 23.0],
    relative_humidity_2m: [48, 45, 40, 55],
    wind_speed_10m: [8.2, 14.5, 21.0, 6.0],
    precipitation_probability: [5, 10, 45, 0],
    precipitation: [0, 0, 1.2, 0],
  },
};

describe("FAZ 08 — Hava Durumu & Uçuş Uygunluğu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("varsayılan ve özelleştirilebilir eşiklere göre uygunluk rozetini doğru belirler", () => {
    expect(
      evaluateFlightSuitability({ windKmh: 9.5, precipProbability: 10, precipMm: 0 })
        .level,
    ).toBe("SUITABLE");

    expect(
      evaluateFlightSuitability({ windKmh: 15, precipProbability: 10, precipMm: 0 })
        .level,
    ).toBe("CAUTION");

    expect(
      evaluateFlightSuitability({ windKmh: 20, precipProbability: 0, precipMm: 0 })
        .level,
    ).toBe("RISKY");

    expect(
      evaluateFlightSuitability({ windKmh: 5, precipProbability: 35, precipMm: 0 })
        .level,
    ).toBe("RISKY");

    // Özelleştirilmiş eşiklerle (Ayarlar'dan değiştirilebilir)
    expect(
      evaluateFlightSuitability({
        windKmh: 15,
        precipProbability: 10,
        precipMm: 0,
        thresholds: { windSafeMax: 16, windCautionMax: 22, precipProbMax: 40 },
      }).level,
    ).toBe("SUITABLE");
  });

  it("koordinat grid anahtarını 2 haneye yuvarlar ve tarla yoksa bölge yedeğine düşer", () => {
    expect(buildWeatherGridKey(37.8746, 32.4932)).toBe("37.87,32.49");
    const adana = resolveFallbackCoordinates({ regionText: "Ceyhan / Adana" });
    expect(adana.lat).toBeCloseTo(37.0, 1);
    expect(adana.locationLabel).toContain("Adana");
  });

  it("Open-Meteo yanıtından saatlik tahmin, günlük özet ve zorunlu atıf üretir", () => {
    const dto = buildForecastFromOpenMeteoPayload({
      payload: SAMPLE_OPEN_METEO,
      gridKey: "37.87,32.49",
      lat: 37.87,
      lng: 32.49,
      locationLabel: "Konya",
      fetchedAt: new Date("2026-06-10T05:00:00Z"),
      isStale: false,
      staleWarning: null,
      thresholds: { windSafeMax: 12, windCautionMax: 18, precipProbMax: 30 },
      now: new Date("2026-06-10T05:05:00Z"),
    });

    expect(dto).not.toBeNull();
    expect(dto?.attribution).toBe(OPEN_METEO_ATTRIBUTION);
    expect(dto?.dailySummary.find((d) => d.date === "2026-06-10")?.suitability).toBe(
      "RISKY",
    );
    expect(dto?.dailySummary.find((d) => d.date === "2026-06-11")?.suitability).toBe(
      "SUITABLE",
    );
  });

  it("1 saatlik önbellekten döner ve servis hatasında son başarılı veriyi güncel olmayabilir uyarısıyla sunar", async () => {
    const now = new Date("2026-06-10T06:00:00Z");
    const mockFetch = vi.fn();

    // 1) Taze cache (30 dk önce) -> fetch çağrılmaz
    vi.mocked(db.weatherCache.findUnique).mockResolvedValueOnce({
      id: "wc-1",
      gridKey: "37.87,32.49",
      lat: "37.870000" as never,
      lng: "32.490000" as never,
      fetchedAt: new Date("2026-06-10T05:30:00Z"),
      payload: SAMPLE_OPEN_METEO as never,
      createdAt: now,
      updatedAt: now,
    });

    const fresh = await getWeatherForecastForCoords({
      lat: 37.87,
      lng: 32.49,
      locationLabel: "Konya",
      thresholds: { windSafeMax: 12, windCautionMax: 18, precipProbMax: 30 },
      now,
      fetcher: mockFetch as unknown as typeof fetch,
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(fresh?.isStale).toBe(false);

    // 2) Süresi dolmuş cache (2 saat önce) + ağ hatası -> stale fallback
    vi.mocked(db.weatherCache.findUnique).mockResolvedValueOnce({
      id: "wc-1",
      gridKey: "37.87,32.49",
      lat: "37.870000" as never,
      lng: "32.490000" as never,
      fetchedAt: new Date("2026-06-10T04:00:00Z"),
      payload: SAMPLE_OPEN_METEO as never,
      createdAt: now,
      updatedAt: now,
    });
    mockFetch.mockRejectedValueOnce(new Error("Rate limit 429"));

    const stale = await getWeatherForecastForCoords({
      lat: 37.87,
      lng: 32.49,
      locationLabel: "Konya",
      thresholds: { windSafeMax: 12, windCautionMax: 18, precipProbMax: 30 },
      now,
      fetcher: mockFetch as unknown as typeof fetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(stale?.isStale).toBe(true);
    expect(stale?.staleWarning).toContain("güncel olmayabilir");
  });
});

describe("FAZ 08 — Filo Bakım & İlaç Stok Matematiği", () => {
  it("stok hiçbir koşulda eksiye düşmez ve Decimal hassasiyetle hesaplanır", () => {
    const afterIn = computeNextStockBalance({
      currentBalance: "10.250",
      type: "IN",
      quantity: "4.750",
    });
    expect(afterIn.toFixed(3)).toBe("15.000");

    const afterOut = computeNextStockBalance({
      currentBalance: "15.000",
      type: "OUT",
      quantity: "12.500",
    });
    expect(afterOut.toFixed(3)).toBe("2.500");

    expect(() =>
      computeNextStockBalance({
        currentBalance: "2.500",
        type: "OUT",
        quantity: "3.000",
      }),
    ).toThrow(/eksiye düşemez/i);

    expect(() =>
      computeNextStockBalance({
        currentBalance: "2.500",
        type: "ADJUST",
        quantity: "-3.000",
      }),
    ).toThrow(/eksiye düşemez/i);
  });

  it("operasyon iptalinde ilişkili stok çıkışlarını ters hareket ile geri alır", async () => {
    const updates: Array<{ id: string; balance: string }> = [];
    const createdMovements: Array<{ type: string; qty: string; reversesMovementId: string | null }> = [];

    const fakeTx = {
      stockMovement: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "mov-out-1",
            chemicalStockId: "chem-1",
            quantity: { toString: () => "5.000" },
          },
        ]),
        create: vi.fn().mockImplementation(async ({ data }) => {
          createdMovements.push({
            type: data.type,
            qty: data.quantity.toString(),
            reversesMovementId: data.reversesMovementId,
          });
          return { id: "mov-rev-1" };
        }),
      },
      chemicalStock: {
        findFirst: vi.fn().mockResolvedValue({
          id: "chem-1",
          name: "Herbisit A",
          currentQuantity: { toString: () => "10.000" },
        }),
        update: vi.fn().mockImplementation(async ({ where, data }) => {
          updates.push({
            id: where.id,
            balance: data.currentQuantity.toString(),
          });
        }),
      },
    };

    const count = await reverseOperationStockMovementsInTx(fakeTx as never, {
      operationId: "op-1",
      reason: "Hava nedeniyle iptal",
    });

    expect(count).toBe(1);
    expect(updates).toEqual([{ id: "chem-1", balance: "15" }]);
    expect(createdMovements).toEqual([
      { type: "IN", qty: "5", reversesMovementId: "mov-out-1" },
    ]);
  });

  it("dron bakım eşiği durumunu (OK / DUE_SOON / OVERDUE) doğru hesaplar", () => {
    expect(
      evaluateDroneMaintenanceAlert({
        totalFlightHours: "40.00",
        nextMaintenanceHours: "100.00",
        warnBeforeHours: "10.00",
      }).alert,
    ).toBe("OK");

    expect(
      evaluateDroneMaintenanceAlert({
        totalFlightHours: "92.50",
        nextMaintenanceHours: "100.00",
        warnBeforeHours: "10.00",
      }).alert,
    ).toBe("DUE_SOON");

    expect(
      evaluateDroneMaintenanceAlert({
        totalFlightHours: "102.00",
        nextMaintenanceHours: "100.00",
        warnBeforeHours: "10.00",
      }).alert,
    ).toBe("OVERDUE");
  });
});
