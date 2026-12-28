import { beforeEach, describe, expect, it, vi } from "vitest";

const mockUserFindUnique = vi.fn();
const mockCustomerFindFirst = vi.fn();
const mockOrgFindUnique = vi.fn();
const mockOrgFindFirst = vi.fn();
const mockOrgCreate = vi.fn();
const mockUserCreate = vi.fn();
const mockAccountCreate = vi.fn();
const mockCustomerCreate = vi.fn();
const mockTransaction = vi.fn();
const mockRateCheck = vi.fn();
const mockRateHit = vi.fn();
const mockLogAudit = vi.fn();
const mockNotifyStaffInApp = vi.fn();
const mockSignInEmail = vi.fn();

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
    },
    customer: {
      findFirst: (...args: unknown[]) => mockCustomerFindFirst(...args),
    },
    organization: {
      findUnique: (...args: unknown[]) => mockOrgFindUnique(...args),
      findFirst: (...args: unknown[]) => mockOrgFindFirst(...args),
    },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => mockTransaction(fn),
  },
}));

vi.mock("@/server/services/ratelimit.service", () => ({
  check: (...args: unknown[]) => mockRateCheck(...args),
  hit: (...args: unknown[]) => mockRateHit(...args),
}));

vi.mock("@/server/services/audit.service", () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

vi.mock("@/server/services/in-app-notification.service", () => ({
  notifyStaffInApp: (...args: unknown[]) => mockNotifyStaffInApp(...args),
}));

vi.mock("@/lib/auth", () => ({
  getAuth: () => ({
    api: {
      signInEmail: (...args: unknown[]) => mockSignInEmail(...args),
    },
  }),
}));

vi.mock("better-auth/crypto", () => ({
  hashPassword: vi.fn(async () => "hashed-password"),
  verifyPassword: vi.fn(async () => false),
}));

import { registerCustomerSchema } from "@/lib/validators/auth";
import { registerCustomerAccount } from "@/server/services/register.service";

const basePayload = {
  accountType: "CUSTOMER" as const,
  companyName: "",
  organizationSlug: "",
  fullName: "Ahmet Yılmaz",
  phone: "0 532 123 45 67",
  region: "Polatlı / Ankara",
  email: "ahmet@example.com",
  password: "Guclu!Sifre2026",
  confirmPassword: "Guclu!Sifre2026",
  kvkkConsent: true,
  website: "",
};

describe("Çok kiracılı kayıt (Müşteri ve Yönetici/Şirket)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateCheck.mockResolvedValue({ allowed: true, retryAfterSec: 0 });
    mockRateHit.mockResolvedValue({
      allowed: true,
      count: 1,
      resetAt: new Date(Date.now() + 900_000),
    });
    mockUserFindUnique.mockResolvedValue(null);
    mockCustomerFindFirst.mockResolvedValue(null);
    mockOrgFindUnique.mockResolvedValue({
      id: "org_default_drotar",
      slug: "drotar-demo",
    });
    mockOrgFindFirst.mockResolvedValue({
      id: "org_custom_1",
      slug: "anadolu-dron",
    });
    mockOrgCreate.mockResolvedValue({
      id: "org_new_1",
      slug: "anadolu-dron-ab12",
      name: "Anadolu Dron İlaçlama",
    });
    mockUserCreate.mockResolvedValue({
      id: "u_new_1",
      email: "ahmet@example.com",
      name: "Ahmet Yılmaz",
      role: "CUSTOMER",
    });
    mockAccountCreate.mockResolvedValue({ id: "acc_1" });
    mockCustomerCreate.mockResolvedValue({ id: "cust_1" });
    mockTransaction.mockImplementation(async (fn) =>
      fn({
        organization: { create: mockOrgCreate },
        user: { create: mockUserCreate },
        account: { create: mockAccountCreate },
        customer: { create: mockCustomerCreate },
      }),
    );
    mockSignInEmail.mockResolvedValue({ user: { id: "u_new_1" } });
  });

  it("Zod şeması telefonu normalize eder, KVKK ve Yönetici şirket adı zorunluluğunu denetler", () => {
    const ok = registerCustomerSchema.parse(basePayload);
    expect(ok.phone).toBe("+905321234567");

    expect(
      registerCustomerSchema.safeParse({ ...basePayload, kvkkConsent: false }).success,
    ).toBe(false);

    expect(
      registerCustomerSchema.safeParse({
        ...basePayload,
        accountType: "ADMIN",
        companyName: "",
      }).success,
    ).toBe(false);
  });

  it("honeypot doluysa veritabanına yazmadan reddeder", async () => {
    await expect(
      registerCustomerAccount({
        input: { ...basePayload, phone: "+905321234567", website: "http://spam.example" },
        ip: "127.0.0.1",
        requestHeaders: new Headers(),
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("rate limit aşıldığında RATE_LIMITED döner", async () => {
    mockRateCheck.mockResolvedValue({ allowed: false, retryAfterSec: 120 });
    await expect(
      registerCustomerAccount({
        input: { ...basePayload, phone: "+905321234567" },
        ip: "127.0.0.1",
        requestHeaders: new Headers(),
      }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("Müşteri kaydında mevcut telefon/e-posta varsa otomatik bağlamadan CONFLICT döner", async () => {
    mockCustomerFindFirst.mockResolvedValue({ id: "cust_existing" });
    await expect(
      registerCustomerAccount({
        input: { ...basePayload, phone: "+905321234567" },
        ip: "127.0.0.1",
        requestHeaders: new Headers(),
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mockTransaction).not.toHaveBeenCalled();
  });

  it("Müşteri kaydında role CUSTOMER, accountId=user.id ve organizationId atanır", async () => {
    const result = await registerCustomerAccount({
      input: { ...basePayload, phone: "+905321234567" },
      ip: "127.0.0.1",
      requestHeaders: new Headers(),
    });

    expect(result).toMatchObject({ signedIn: true, redirectTo: "/portal" });
    expect(mockUserCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          role: "CUSTOMER",
          organizationId: "org_default_drotar",
        }),
      }),
    );
    expect(mockAccountCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "u_new_1",
          accountId: "u_new_1",
          providerId: "credential",
        }),
      }),
    );
    expect(mockCustomerCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "u_new_1",
          organizationId: "org_default_drotar",
        }),
      }),
    );
    expect(mockNotifyStaffInApp).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org_default_drotar",
        roles: ["ADMIN"],
        href: "/dashboard/customers/cust_1",
      }),
    );
  });

  it("Yönetici kaydında yeni izole Organization oluşturulur ve /dashboard'a yönlendirilir", async () => {
    mockUserCreate.mockResolvedValue({
      id: "u_admin_2",
      role: "ADMIN",
    });

    const result = await registerCustomerAccount({
      input: {
        ...basePayload,
        accountType: "ADMIN",
        companyName: "Anadolu Dron İlaçlama",
        phone: "+905321234567",
      },
      ip: "127.0.0.1",
      requestHeaders: new Headers(),
    });

    expect(result).toMatchObject({ signedIn: true, redirectTo: "/dashboard" });
    expect(mockOrgCreate).toHaveBeenCalledTimes(1);
    expect(mockUserCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          role: "ADMIN",
          organizationId: "org_new_1",
        }),
      }),
    );
    expect(mockAccountCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "u_admin_2",
          accountId: "u_admin_2",
          providerId: "credential",
        }),
      }),
    );
    expect(mockCustomerCreate).not.toHaveBeenCalled();
  });
});
