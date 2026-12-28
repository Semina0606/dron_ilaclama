import { describe, expect, it } from "vitest";
import {
  calculateOperationPrice,
  PricingError,
  resolveEffectiveRates,
  splitTotalByVat,
  type GeneralPricingConfig,
} from "./pricing";

describe("calculateOperationPrice", () => {
  it("PER_DECARE modelinde KDV hariç tutarı doğru hesaplar", () => {
    const result = calculateOperationPrice({
      pricingModel: "PER_DECARE",
      sprayedDecare: "45.50",
      durationHours: "2.00",
      hourlyRate: "1500.00",
      decareRate: "120.00",
      vatRate: "20",
      vatMode: "EXCLUDED",
    });

    expect(result.decareAmount).toBe("5460.00");
    expect(result.hourlyAmount).toBe("0.00");
    expect(result.subtotal).toBe("5460.00");
    expect(result.vatAmount).toBe("1092.00");
    expect(result.totalAmount).toBe("6552.00");
  });

  it("HOURLY modelinde yol saati kapalıyken sadece çalışma saatini faturalar", () => {
    const result = calculateOperationPrice({
      pricingModel: "HOURLY",
      sprayedDecare: "30.00",
      durationHours: "2.50",
      travelHours: "1.00",
      billableTravel: false,
      hourlyRate: "1200.00",
      decareRate: "100.00",
      vatRate: "20",
      vatMode: "EXCLUDED",
    });

    expect(result.billableHours).toBe("2.50");
    expect(result.workHoursAmount).toBe("3000.00");
    expect(result.travelHoursAmount).toBe("0.00");
    expect(result.hourlyAmount).toBe("3000.00");
    expect(result.subtotal).toBe("3000.00");
    expect(result.vatAmount).toBe("600.00");
    expect(result.totalAmount).toBe("3600.00");
  });

  it("HOURLY modelinde yol saati açıkken yol süresini de fiyata ekler", () => {
    const result = calculateOperationPrice({
      pricingModel: "HOURLY",
      sprayedDecare: "30.00",
      durationHours: "2.50",
      travelHours: "0.75",
      billableTravel: true,
      hourlyRate: "1200.00",
      decareRate: "100.00",
      vatRate: "20",
      vatMode: "EXCLUDED",
    });

    expect(result.billableHours).toBe("3.25");
    expect(result.workHoursAmount).toBe("3000.00");
    expect(result.travelHoursAmount).toBe("900.00");
    expect(result.hourlyAmount).toBe("3900.00");
    expect(result.subtotal).toBe("3900.00");
    expect(result.vatAmount).toBe("780.00");
    expect(result.totalAmount).toBe("4680.00");
    expect(result.lines.some((l) => l.code === "TRAVEL")).toBe(true);
  });

  it("HYBRID modelinde dönüm ve saat toplamını, ekstra ücreti ve indirimi hesaplar", () => {
    const result = calculateOperationPrice({
      pricingModel: "HYBRID",
      sprayedDecare: "20",
      durationHours: "1.5",
      travelHours: "0.5",
      billableTravel: true,
      hourlyRate: "1000",
      decareRate: "80",
      extraFee: "250.50",
      discount: "150.50",
      vatRate: "10",
      vatMode: "EXCLUDED",
    });

    // decare: 20 * 80 = 1600
    // hourly: (1.5 + 0.5) * 1000 = 2000
    // base: 3600 + 250.50 - 150.50 = 3700.00
    // vat 10%: 370.00 -> total: 4070.00
    expect(result.decareAmount).toBe("1600.00");
    expect(result.hourlyAmount).toBe("2000.00");
    expect(result.baseAmount).toBe("3600.00");
    expect(result.subtotal).toBe("3700.00");
    expect(result.vatAmount).toBe("370.00");
    expect(result.totalAmount).toBe("4070.00");
  });

  it("KDV DAHİL (INCLUDED) modunda matrah ve KDV'yi kuruş sapması olmadan ayırır", () => {
    const result = calculateOperationPrice({
      pricingModel: "PER_DECARE",
      sprayedDecare: "1",
      durationHours: "1",
      hourlyRate: "0",
      decareRate: "100.00",
      vatRate: "20",
      vatMode: "INCLUDED",
    });

    // 100 / 1.20 = 83.3333 -> 83.33; KDV = 100 - 83.33 = 16.67
    expect(result.totalAmount).toBe("100.00");
    expect(result.subtotal).toBe("83.33");
    expect(result.vatAmount).toBe("16.67");
  });

  it("ROUND_HALF_UP kuruş yuvarlamasını kesin yapar (0.005 yukarı)", () => {
    const result = calculateOperationPrice({
      pricingModel: "PER_DECARE",
      sprayedDecare: "1",
      durationHours: "1",
      hourlyRate: "0",
      decareRate: "10.05",
      vatRate: "10",
      vatMode: "EXCLUDED",
    });

    // 10.05 * 0.10 = 1.005 -> ROUND_HALF_UP = 1.01
    expect(result.subtotal).toBe("10.05");
    expect(result.vatAmount).toBe("1.01");
    expect(result.totalAmount).toBe("11.06");
  });

  it("Türkçe virgüllü ondalık girişleri doğru ayrıştırır", () => {
    const result = calculateOperationPrice({
      pricingModel: "PER_DECARE",
      sprayedDecare: "12,50",
      durationHours: "1,25",
      hourlyRate: "0",
      decareRate: "100,00",
      vatRate: "0",
      vatMode: "EXCLUDED",
    });

    expect(result.subtotal).toBe("1250.00");
    expect(result.vatAmount).toBe("0.00");
    expect(result.totalAmount).toBe("1250.00");
  });

  it("İndirim ara toplamı aştığında hata fırlatır (negatif toplam yok)", () => {
    expect(() =>
      calculateOperationPrice({
        pricingModel: "PER_DECARE",
        sprayedDecare: "10",
        durationHours: "1",
        hourlyRate: "0",
        decareRate: "50",
        extraFee: "100",
        discount: "600.01",
        vatRate: "20",
        vatMode: "EXCLUDED",
      }),
    ).toThrow(PricingError);
  });

  it("İndirim ara toplama eşit olduğunda toplam 0.00 döner", () => {
    const result = calculateOperationPrice({
      pricingModel: "PER_DECARE",
      sprayedDecare: "10",
      durationHours: "1",
      hourlyRate: "0",
      decareRate: "50",
      discount: "500",
      vatRate: "20",
      vatMode: "EXCLUDED",
    });

    expect(result.subtotal).toBe("0.00");
    expect(result.vatAmount).toBe("0.00");
    expect(result.totalAmount).toBe("0.00");
  });

  it("Sıfır, negatif veya aşırı değerleri reddeder", () => {
    // PER_DECARE ile 0 dönüm
    expect(() =>
      calculateOperationPrice({
        pricingModel: "PER_DECARE",
        sprayedDecare: "0",
        durationHours: "1",
        hourlyRate: "1000",
        decareRate: "100",
        vatRate: "20",
        vatMode: "EXCLUDED",
      }),
    ).toThrow(PricingError);

    // HOURLY ile 0 saat
    expect(() =>
      calculateOperationPrice({
        pricingModel: "HOURLY",
        sprayedDecare: "10",
        durationHours: "0",
        hourlyRate: "1000",
        decareRate: "100",
        vatRate: "20",
        vatMode: "EXCLUDED",
      }),
    ).toThrow(PricingError);

    // Negatif fiyat
    expect(() =>
      calculateOperationPrice({
        pricingModel: "PER_DECARE",
        sprayedDecare: "10",
        durationHours: "1",
        hourlyRate: "1000",
        decareRate: "-10",
        vatRate: "20",
        vatMode: "EXCLUDED",
      }),
    ).toThrow(PricingError);

    // Aşırı çalışma saati (> 24)
    expect(() =>
      calculateOperationPrice({
        pricingModel: "HOURLY",
        sprayedDecare: "10",
        durationHours: "25",
        hourlyRate: "1000",
        decareRate: "100",
        vatRate: "20",
        vatMode: "EXCLUDED",
      }),
    ).toThrow(PricingError);

    // Aşırı KDV (> 100)
    expect(() =>
      calculateOperationPrice({
        pricingModel: "PER_DECARE",
        sprayedDecare: "10",
        durationHours: "1",
        hourlyRate: "1000",
        decareRate: "100",
        vatRate: "101",
        vatMode: "EXCLUDED",
      }),
    ).toThrow(PricingError);
  });
});

describe("resolveEffectiveRates", () => {
  const general: GeneralPricingConfig = {
    hourlyRate: "1500.00",
    decareRate: "120.00",
    vatRate: "20.00",
    vatMode: "EXCLUDED",
  };

  it("Geçerli özel fiyat varsa genel fiyat yerine özel fiyatı seçer", () => {
    const resolved = resolveEffectiveRates(
      general,
      [
        {
          id: "ovr-1",
          hourlyRate: "1300.00",
          decareRate: "95.00",
          validFrom: "2026-01-01",
          validTo: "2026-12-31",
        },
      ],
      "2026-06-15",
    );

    expect(resolved.priceSource).toBe("CUSTOMER_OVERRIDE");
    expect(resolved.overrideId).toBe("ovr-1");
    expect(resolved.hourlyRate).toBe("1300.00");
    expect(resolved.decareRate).toBe("95.00");
  });

  it("Özel fiyatta yalnız tek birim tanımlıysa diğerinde genel fiyatı korur", () => {
    const resolved = resolveEffectiveRates(
      general,
      [
        {
          id: "ovr-partial",
          hourlyRate: null,
          decareRate: "90.00",
          validFrom: "2026-01-01",
          validTo: null,
        },
      ],
      "2026-06-15",
    );

    expect(resolved.priceSource).toBe("CUSTOMER_OVERRIDE");
    expect(resolved.decareRate).toBe("90.00");
    expect(resolved.hourlyRate).toBe("1500.00");
  });

  it("Süresi dolmuş veya henüz başlamamış özel fiyatı yok sayar", () => {
    const resolved = resolveEffectiveRates(
      general,
      [
        {
          id: "ovr-expired",
          hourlyRate: "1000.00",
          decareRate: "80.00",
          validFrom: "2025-01-01",
          validTo: "2025-12-31",
        },
        {
          id: "ovr-future",
          hourlyRate: "1100.00",
          decareRate: "85.00",
          validFrom: "2027-01-01",
          validTo: null,
        },
      ],
      "2026-06-15",
    );

    expect(resolved.priceSource).toBe("GENERAL");
    expect(resolved.overrideId).toBeNull();
    expect(resolved.hourlyRate).toBe("1500.00");
    expect(resolved.decareRate).toBe("120.00");
  });

  it("Tekliften operasyona dönüştürülürken aynı snapshot ile kuruşu kuruşuna eşit tutar üretir", () => {
    const quoteCalc = calculateOperationPrice({
      pricingModel: "HYBRID",
      sprayedDecare: "35.25",
      durationHours: "2.25",
      travelHours: "0.50",
      billableTravel: true,
      hourlyRate: "1350.00",
      decareRate: "97.50",
      extraFee: "180.00",
      discount: "75.00",
      vatRate: "20.00",
      vatMode: "INCLUDED",
    });

    // Genel fiyatlar degisse bile teklif snapshot'i ile yeniden hesaplanan operasyon tutari birebir aynidir
    const opFromQuoteCalc = calculateOperationPrice({
      pricingModel: quoteCalc.pricingModel,
      sprayedDecare: "35.25",
      durationHours: "2.25",
      travelHours: "0.50",
      billableTravel: true,
      hourlyRate: quoteCalc.hourlyRate,
      decareRate: quoteCalc.decareRate,
      extraFee: quoteCalc.extraFee,
      discount: quoteCalc.discount,
      vatRate: quoteCalc.vatRate,
      vatMode: quoteCalc.vatMode,
    });

    expect(opFromQuoteCalc.subtotal).toBe(quoteCalc.subtotal);
    expect(opFromQuoteCalc.vatAmount).toBe(quoteCalc.vatAmount);
    expect(opFromQuoteCalc.totalAmount).toBe(quoteCalc.totalAmount);
  });

  it("totalAmountOverride ve splitTotalByVat elle belirlenen genel toplamı KDV ile kuruşu kuruşuna böler", () => {
    const manualCalc = calculateOperationPrice({
      pricingModel: "HOURLY",
      sprayedDecare: "50.00",
      durationHours: "1.00",
      hourlyRate: "0.00",
      decareRate: "0.00",
      extraFee: "500.00",
      vatRate: "20.00",
      vatMode: "EXCLUDED",
      totalAmountOverride: "800",
    });

    expect(manualCalc.totalAmount).toBe("800.00");
    expect(manualCalc.subtotal).toBe("666.67");
    expect(manualCalc.vatAmount).toBe("133.33");

    const zeroVatSplit = splitTotalByVat("1250,50", "0");
    expect(zeroVatSplit).toEqual({
      subtotal: "1250.50",
      vatAmount: "0.00",
      totalAmount: "1250.50",
    });
  });
});
