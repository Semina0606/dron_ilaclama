import { describe, expect, it } from "vitest";
import { parseServerEnv, parseStorageEnv } from "@/lib/env";
import { maskPiiString, sanitizeForLog } from "@/server/services/logger";

describe("logger PII masking", () => {
  it("telefon, e-posta ve IBAN bilgilerini maskeler", () => {
    const masked = maskPiiString(
      "Müşteri ali.yilmaz@example.com, 0532 123 45 67, TR33 0006 1005 1978 6457 8413 26",
    );
    expect(masked).not.toContain("ali.yilmaz@example.com");
    expect(masked).not.toContain("123 45 67");
    expect(masked).not.toContain("1978 6457");
    expect(masked).toContain("al***@example.com");
    expect(masked).toContain("+905*******");
    expect(masked).toContain("TR**[REDACTED_IBAN]");
  });

  it("hassas nesne alanlarını gizler", () => {
    const cleaned = sanitizeForLog({
      password: "super-secret-password",
      token: "jwt-token",
      note: "Normal kayıt",
    }) as Record<string, unknown>;

    expect(cleaned.password).toBe("[REDACTED]");
    expect(cleaned.token).toBe("[REDACTED]");
    expect(cleaned.note).toBe("Normal kayıt");
  });
});

describe("env validation", () => {
  it("eksik DATABASE_URL için açık hata fırlatır", () => {
    expect(() =>
      parseServerEnv({ NODE_ENV: "test" } as NodeJS.ProcessEnv),
    ).toThrow(/DATABASE_URL/);
  });

  it("geçerli ortam değişkenlerini doğrular", () => {
    const env = parseServerEnv({
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/drotar",
      APP_URL: "https://drotar.example.com",
    } as NodeJS.ProcessEnv);
    expect(env.NODE_ENV).toBe("production");
    expect(env.LOG_LEVEL).toBe("info");
  });

  it("eksik R2/S3 ayarlarında açık hata fırlatır", () => {
    expect(() =>
      parseStorageEnv({ NODE_ENV: "test" } as NodeJS.ProcessEnv),
    ).toThrow(/S3_ENDPOINT/);
  });
});
