import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AppError, safeAction } from "@/server/action";
import { AuthError, type SessionUser } from "@/server/dal/guards";

const mockRequireUser = vi.fn<() => Promise<SessionUser>>();
const mockRequireRole = vi.fn<() => Promise<SessionUser>>();
const mockLogAudit = vi.fn();

vi.mock("next/headers", () => ({
  headers: vi.fn(async () => new Headers({ "x-forwarded-for": "198.51.100.42" })),
}));

vi.mock("@/server/dal/guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/dal/guards")>();
  return {
    ...actual,
    requireUser: () => mockRequireUser(),
    requireRole: () => mockRequireRole(),
  };
});

vi.mock("@/server/services/audit.service", () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

const sampleSchema = z.object({
  title: z.string().min(3, "Başlık en az 3 karakter olmalıdır."),
});

describe("safeAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("oturum açılmamış kullanıcıyı reddeder", async () => {
    mockRequireUser.mockRejectedValue(new AuthError("UNAUTHENTICATED"));

    const action = safeAction({
      schema: sampleSchema,
      handler: async ({ input }) => ({ id: "rec_1", title: input.title }),
    });

    const result = await action({ title: "Geçerli Başlık" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UNAUTHENTICATED");
      expect(result.error.message).toContain("oturum");
    }
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("yetkisiz rolü reddeder", async () => {
    mockRequireRole.mockRejectedValue(new AuthError("FORBIDDEN"));

    const action = safeAction({
      roles: ["ADMIN"],
      schema: sampleSchema,
      handler: async ({ input }) => ({ id: "rec_1", title: input.title }),
    });

    const result = await action({ title: "Geçerli Başlık" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("FORBIDDEN");
    }
  });

  it("geçersiz girdide Zod alan hatalarını Türkçe döner", async () => {
    mockRequireUser.mockResolvedValue({
      id: "usr_1",
      email: "admin@drotar.test",
      role: "ADMIN",
    });

    const action = safeAction({
      schema: sampleSchema,
      handler: async ({ input }) => ({ id: "rec_1", title: input.title }),
    });

    const result = await action({ title: "ab" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("VALIDATION");
      expect(result.error.fieldErrors?.title).toContain(
        "Başlık en az 3 karakter olmalıdır.",
      );
    }
    expect(mockLogAudit).not.toHaveBeenCalled();
  });

  it("başarılı mutasyonda sonucu döner ve AuditLog yazar", async () => {
    mockRequireRole.mockResolvedValue({
      id: "usr_1",
      email: "admin@drotar.test",
      role: "ADMIN",
    });
    mockLogAudit.mockResolvedValue(undefined);

    const action = safeAction({
      roles: ["ADMIN"],
      schema: sampleSchema,
      handler: async ({ input, user, setAudit }) => {
        const result = {
          id: "bp_1",
          title: input.title,
          actor: user?.id ?? null,
        };
        setAudit({
          action: "BUSINESS_UPDATED",
          entity: "BusinessProfile",
          entityId: result.id,
          newData: { title: input.title },
        });
        return result;
      },
    });

    const result = await action({ title: "DROTAR Tarım" });

    expect(result).toEqual({
      ok: true,
      data: { id: "bp_1", title: "DROTAR Tarım", actor: "usr_1" },
    });
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "usr_1",
        action: "BUSINESS_UPDATED",
        entity: "BusinessProfile",
        entityId: "bp_1",
        ip: "198.51.100.42",
      }),
    );
  });

  it("beklenmeyen hatada stack sızdırmaz ve referans kodu üretir", async () => {
    mockRequireUser.mockResolvedValue({
      id: "usr_1",
      email: "admin@drotar.test",
      role: "ADMIN",
    });

    const action = safeAction({
      schema: sampleSchema,
      handler: async () => {
        throw new Error("DB secret internal failure");
      },
    });

    const result = await action({ title: "Geçerli Başlık" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("INTERNAL");
      expect(result.error.referenceId).toMatch(/^DRT-[A-F0-9]{8}$/);
      expect(result.error.message).not.toContain("DB secret");
    }
  });

  it("AppError iş kuralı hatalarını güvenle iletir", async () => {
    mockRequireUser.mockResolvedValue({
      id: "usr_1",
      email: "admin@drotar.test",
      role: "ADMIN",
    });

    const action = safeAction({
      schema: sampleSchema,
      handler: async () => {
        throw new AppError("CONFLICT", "Bu kayıt zaten mevcut.");
      },
    });

    const result = await action({ title: "Geçerli Başlık" });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("CONFLICT");
      expect(result.error.message).toBe("Bu kayıt zaten mevcut.");
    }
  });
});
