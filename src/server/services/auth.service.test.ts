import { beforeEach, describe, expect, it, vi } from "vitest";
import { isCommonPassword, newPasswordSchema } from "@/lib/validators/auth";
import { AppError } from "@/server/action";
import {
  INVALID_CREDENTIALS_MESSAGE,
  loginWithPassword,
  verifyTwoFactorLogin,
} from "@/server/services/auth.service";

const {
  mockFindUser,
  mockFindSessions,
  mockSignInEmail,
  mockVerifyTOTP,
  mockVerifyBackupCodeApi,
  mockVerifyPassword,
  mockHashPassword,
  mockLogAudit,
  mockSendNewDeviceEmail,
  rateStore,
} = vi.hoisted(() => ({
  mockFindUser: vi.fn(),
  mockFindSessions: vi.fn(),
  mockSignInEmail: vi.fn(),
  mockVerifyTOTP: vi.fn(),
  mockVerifyBackupCodeApi: vi.fn(),
  mockVerifyPassword: vi.fn(),
  mockHashPassword: vi.fn(async () => "dummy-salt:dummy-hash"),
  mockLogAudit: vi.fn(),
  mockSendNewDeviceEmail: vi.fn(),
  rateStore: new Map<string, { count: number; resetAt: Date }>(),
}));

vi.mock("better-auth/crypto", () => ({
  hashPassword: mockHashPassword,
  verifyPassword: mockVerifyPassword,
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mockFindUser,
    },
    session: {
      findMany: mockFindSessions,
    },
  },
}));

vi.mock("@/lib/auth", () => ({
  getAuth: () => ({
    api: {
      signInEmail: mockSignInEmail,
      verifyTOTP: mockVerifyTOTP,
      verifyBackupCode: mockVerifyBackupCodeApi,
    },
  }),
}));

vi.mock("@/server/services/audit.service", () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

vi.mock("@/server/services/mail.service", () => ({
  sendNewDeviceLoginEmail: (...args: unknown[]) =>
    mockSendNewDeviceEmail(...args),
}));

vi.mock("@/server/services/ratelimit.service", () => ({
  check: vi.fn(async (key: string, limit: number) => {
    const entry = rateStore.get(key);
    if (!entry || entry.resetAt <= new Date()) return null;
    const allowed = entry.count < limit;
    const retryAfterSec = allowed
      ? 0
      : Math.max(1, Math.ceil((entry.resetAt.getTime() - Date.now()) / 1000));
    return {
      allowed,
      count: entry.count,
      remaining: Math.max(0, limit - entry.count),
      resetAt: entry.resetAt,
      retryAfterSec,
    };
  }),
  hit: vi.fn(async (key: string, limit: number, windowSec: number) => {
    const now = new Date();
    const existing = rateStore.get(key);
    const next =
      !existing || existing.resetAt <= now
        ? { count: 1, resetAt: new Date(now.getTime() + windowSec * 1000) }
        : { count: existing.count + 1, resetAt: existing.resetAt };
    rateStore.set(key, next);
    const allowed = next.count <= limit;
    const retryAfterSec = allowed
      ? 0
      : Math.max(1, Math.ceil((next.resetAt.getTime() - now.getTime()) / 1000));
    return {
      allowed,
      count: next.count,
      remaining: Math.max(0, limit - next.count),
      resetAt: next.resetAt,
      retryAfterSec,
    };
  }),
  reset: vi.fn(async (key: string) => {
    rateStore.delete(key);
  }),
}));

describe("auth.service giriş ve brute-force koruması", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rateStore.clear();
    mockFindSessions.mockResolvedValue([]);
    mockVerifyPassword.mockResolvedValue(false);
  });

  it("var olmayan e-postada sahte hash doğrular ve genel hata mesajı döner", async () => {
    mockFindUser.mockResolvedValue(null);

    await expect(
      loginWithPassword({
        email: "yok@drotar.test",
        password: "wrong-password-123",
        ip: "198.51.100.10",
        userAgent: "TestAgent",
        requestHeaders: new Headers(),
      }),
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message: INVALID_CREDENTIALS_MESSAGE,
    });

    expect(mockVerifyPassword).toHaveBeenCalledTimes(1);
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "LOGIN_FAILED",
        entityId: "yo***@drotar.test",
      }),
    );
  });

  it("yanlış şifrede var olmayan e-posta ile birebir aynı mesajı döner", async () => {
    mockFindUser.mockResolvedValue({
      id: "usr_admin",
      email: "admin@drotar.test",
      name: "Admin",
      role: "ADMIN",
      isActive: true,
      mustChangePassword: false,
      twoFactorEnabled: false,
      accounts: [{ password: "stored-salt:stored-hash" }],
    });
    mockSignInEmail.mockRejectedValue(new Error("INVALID_EMAIL_OR_PASSWORD"));

    await expect(
      loginWithPassword({
        email: "admin@drotar.test",
        password: "yanlis-sifre-999",
        ip: "198.51.100.11",
        userAgent: "TestAgent",
        requestHeaders: new Headers(),
      }),
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message: INVALID_CREDENTIALS_MESSAGE,
    });
  });

  it("5. hatalı denemede geçici bekleme uygular ve kullanıcıyı kalıcı kilitlemez", async () => {
    mockFindUser.mockResolvedValue({
      id: "usr_admin",
      email: "admin@drotar.test",
      name: "Admin",
      role: "ADMIN",
      isActive: true,
      mustChangePassword: false,
      twoFactorEnabled: false,
      accounts: [{ password: "stored-salt:stored-hash" }],
    });
    mockSignInEmail.mockRejectedValue(new Error("INVALID_EMAIL_OR_PASSWORD"));

    const ip = "198.51.100.20";
    for (let i = 1; i <= 4; i++) {
      await expect(
        loginWithPassword({
          email: "admin@drotar.test",
          password: "wrong-password-123",
          ip,
          userAgent: "TestAgent",
          requestHeaders: new Headers(),
        }),
      ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    }

    let fifthError: unknown;
    try {
      await loginWithPassword({
        email: "admin@drotar.test",
        password: "wrong-password-123",
        ip,
        userAgent: "TestAgent",
        requestHeaders: new Headers(),
      });
    } catch (err) {
      fifthError = err;
    }

    expect(fifthError).toBeInstanceOf(AppError);
    expect((fifthError as AppError).code).toBe("RATE_LIMITED");
    expect((fifthError as AppError).message).toMatch(
      /Çok fazla hatalı deneme\. Lütfen \d+ dakika sonra tekrar deneyin\./,
    );
    expect((fifthError as AppError).retryAfterSec).toBeGreaterThan(0);

    // Farklı IP'den doğru şifre ile yönetici giriş yapabilir (kalıcı kilit yok)
    mockSignInEmail.mockResolvedValueOnce({ user: { id: "usr_admin" } });
    const otherIpResult = await loginWithPassword({
      email: "admin@drotar.test",
      password: "dogru-guclu-sifre-2026!",
      ip: "198.51.100.99",
      userAgent: "TestAgent",
      requestHeaders: new Headers(),
    });
    expect(otherIpResult).toEqual({
      requiresTwoFactor: false,
      redirectTo: "/dashboard",
      mustChangePassword: false,
    });
  });

  it("2FA yanlış kod denemesinde 5. hatada rate limit uygular", async () => {
    mockVerifyTOTP.mockRejectedValue(new Error("INVALID_TWO_FACTOR_CODE"));
    const ip = "198.51.100.55";

    for (let i = 1; i <= 4; i++) {
      await expect(
        verifyTwoFactorLogin({
          code: "123456",
          isBackupCode: false,
          ip,
          userAgent: "TestAgent",
          requestHeaders: new Headers(),
        }),
      ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    }

    await expect(
      verifyTwoFactorLogin({
        code: "123456",
        isBackupCode: false,
        ip,
        userAgent: "TestAgent",
        requestHeaders: new Headers(),
      }),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
    });
  });

  it("2FA yedek kodu yalnızca bir kez kullanılabilir", async () => {
    const remainingCodes = new Set(["ALPHA-11111", "BRAVO-22222"]);

    mockVerifyBackupCodeApi.mockImplementation(
      async ({ body }: { body: { code: string } }) => {
        if (!remainingCodes.has(body.code)) {
          throw new Error("INVALID_BACKUP_CODE");
        }
        remainingCodes.delete(body.code);
        return { user: { id: "usr_admin" } };
      },
    );

    mockFindUser.mockResolvedValue({
      id: "usr_admin",
      email: "admin@drotar.test",
      name: "Admin",
      role: "ADMIN",
      isActive: true,
      mustChangePassword: false,
    });

    const firstResult = await verifyTwoFactorLogin({
      code: "ALPHA-11111",
      isBackupCode: true,
      ip: "198.51.100.77",
      userAgent: "TestAgent",
      requestHeaders: new Headers(),
    });
    expect(firstResult).toEqual({
      redirectTo: "/dashboard",
      mustChangePassword: false,
    });

    await expect(
      verifyTwoFactorLogin({
        code: "ALPHA-11111",
        isBackupCode: true,
        ip: "198.51.100.77",
        userAgent: "TestAgent",
        requestHeaders: new Headers(),
      }),
    ).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
      message: "Yedek kod geçersiz veya daha önce kullanılmış.",
    });
  });

  it("şifre politikası kısa ve yaygın şifreleri reddeder", () => {
    expect(newPasswordSchema.safeParse("kisa123").success).toBe(false);
    expect(isCommonPassword("1234567890")).toBe(true);
    expect(newPasswordSchema.safeParse("password123").success).toBe(false);
    expect(
      newPasswordSchema.safeParse("Drotar#Tarla2026!Guvenli").success,
    ).toBe(true);
  });
});
