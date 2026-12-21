import { describe, expect, it } from "vitest";
import {
  formatMoneyTR,
  formatPhoneTR,
  getInitialsTR,
  getIstanbulGreeting,
  maskPhoneTR,
  normalizePhoneTR,
} from "@/lib/format";

describe("format utilities (tr-TR)", () => {
  it("formats string money values without Number precision loss", () => {
    expect(formatMoneyTR("0")).toBe("0,00 ₺");
    expect(formatMoneyTR("1250")).toBe("1.250,00 ₺");
    expect(formatMoneyTR("84250.5")).toBe("84.250,50 ₺");
    expect(formatMoneyTR("9999999999.99")).toBe("9.999.999.999,99 ₺");
    expect(formatMoneyTR("-1250.005")).toBe("-1.250,01 ₺");
    expect(formatMoneyTR("1250,45")).toBe("1.250,45 ₺");
  });

  it("normalizes, formats and masks Turkish mobile numbers", () => {
    expect(normalizePhoneTR("0 532 123 45 67")).toBe("+905321234567");
    expect(normalizePhoneTR("5321234567")).toBe("+905321234567");
    expect(normalizePhoneTR("+905321234567")).toBe("+905321234567");
    expect(normalizePhoneTR("12345")).toBeNull();

    expect(formatPhoneTR("+905321234567")).toBe("0 532 123 45 67");
    expect(maskPhoneTR("+905321234567")).toBe("0 532 *** ** 67");
  });

  it("computes Istanbul timezone greeting", () => {
    // 06:00 UTC = 09:00 Europe/Istanbul -> Gunaydin
    expect(getIstanbulGreeting(new Date("2026-06-15T06:00:00Z"))).toBe(
      "Günaydın",
    );
    // 11:00 UTC = 14:00 Europe/Istanbul -> Iyi gunler
    expect(getIstanbulGreeting(new Date("2026-06-15T11:00:00Z"))).toBe(
      "İyi günler",
    );
    // 17:00 UTC = 20:00 Europe/Istanbul -> Iyi aksamlar
    expect(getIstanbulGreeting(new Date("2026-06-15T17:00:00Z"))).toBe(
      "İyi akşamlar",
    );
  });

  it("computes Turkish uppercase initials safely", () => {
    expect(getInitialsTR("İsmail Çelik")).toBe("İÇ");
    expect(getInitialsTR("ahmet yılmaz")).toBe("AY");
  });
});
