import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import {
  assertCustomerAccess,
  AuthError,
  getHomePathForRole,
  registerCustomerIdResolver,
  requireCustomerId,
  requireRole,
  requireUser,
} from "@/server/dal/guards";

const { mockHeaders, mockGetSession, mockFindUser, mockDeleteSessions } =
  vi.hoisted(() => ({
    mockHeaders: vi.fn(),
    mockGetSession: vi.fn(),
    mockFindUser: vi.fn(),
    mockDeleteSessions: vi.fn(),
  }));

vi.mock("next/headers", () => ({
  headers: () => mockHeaders(),
}));

vi.mock("@/lib/auth", () => ({
  SESSION_ABSOLUTE_MAX_MS: 30 * 24 * 60 * 60 * 1000,
  getAuth: () => ({
    api: {
      getSession: mockGetSession,
    },
  }),
}));

vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mockFindUser,
    },
    session: {
      deleteMany: mockDeleteSessions,
    },
  },
}));

describe("RBAC ve IDOR guard birim testleri", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registerCustomerIdResolver(null);
    mockHeaders.mockResolvedValue(new Headers());
    mockDeleteSessions.mockResolvedValue({ count: 0 });
  });

  it("oturumsuz kullanıcıyı requireUser ile reddeder", async () => {
    mockGetSession.mockResolvedValue(null);

    await expect(requireUser()).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });

  it("CUSTOMER rolünün ADMIN/OPERATOR alanına erişimini engeller", async () => {
    mockGetSession.mockResolvedValue({
      session: { id: "ses_1", createdAt: new Date() },
      user: { id: "usr_cust" },
    });
    mockFindUser.mockResolvedValue({
      id: "usr_cust",
      email: "musteri@drotar.test",
      name: "Müşteri",
      role: "CUSTOMER",
      isActive: true,
      mustChangePassword: false,
      twoFactorEnabled: false,
    });

    await expect(requireRole(["ADMIN", "OPERATOR"])).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(getHomePathForRole("CUSTOMER")).toBe("/portal");
    expect(getHomePathForRole("ADMIN")).toBe("/dashboard");
    expect(getHomePathForRole("OPERATOR")).toBe("/dashboard");
  });

  it("pasifleştirilmiş kullanıcının oturumunu iptal edip erişimi reddeder", async () => {
    mockGetSession.mockResolvedValue({
      session: { id: "ses_inactive", createdAt: new Date() },
      user: { id: "usr_op" },
    });
    mockFindUser.mockResolvedValue({
      id: "usr_op",
      email: "op@drotar.test",
      name: "Operatör",
      role: "OPERATOR",
      isActive: false,
      mustChangePassword: false,
      twoFactorEnabled: false,
    });

    await expect(requireUser()).rejects.toBeInstanceOf(AuthError);
    expect(mockDeleteSessions).toHaveBeenCalledWith({
      where: { id: "ses_inactive" },
    });
  });

  it("30 günlük mutlak oturum süresini aşan oturumu sonlandırır", async () => {
    const expiredCreatedAt = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    mockGetSession.mockResolvedValue({
      session: { id: "ses_old", createdAt: expiredCreatedAt },
      user: { id: "usr_admin" },
    });

    await expect(requireUser()).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
    expect(mockDeleteSessions).toHaveBeenCalledWith({
      where: { id: "ses_old" },
    });
  });

  it("requireCustomerId user.id ile customerId'yi karıştırmaz ve IDOR erişimini engeller", async () => {
    mockGetSession.mockResolvedValue({
      session: { id: "ses_c1", createdAt: new Date() },
      user: { id: "usr_c1" },
    });
    mockFindUser.mockResolvedValue({
      id: "usr_c1",
      email: "c1@drotar.test",
      name: "Çiftçi Ali",
      role: "CUSTOMER",
      isActive: true,
      mustChangePassword: false,
      twoFactorEnabled: false,
    });

    const resolver = vi.fn(async (userId: string) =>
      userId === "usr_c1" ? "cust_101" : null,
    );

    const own = await requireCustomerId(resolver);
    expect(own.customerId).toBe("cust_101");
    expect(own.customerId).not.toBe(own.user.id);

    // Kendi müşteri kaydına erişim başarılı
    await expect(assertCustomerAccess("cust_101", resolver)).resolves.toMatchObject(
      { customerId: "cust_101" },
    );

    // Başka müşterinin kaydına erişim (IDOR) -> FORBIDDEN
    await expect(assertCustomerAccess("cust_202", resolver)).rejects.toMatchObject(
      { code: "FORBIDDEN" },
    );
  });

  it("proxy.ts oturumsuz /dashboard ve /portal isteklerini /login'e yönlendirir", () => {
    const dashReq = new NextRequest("http://localhost:3000/dashboard/settings/users");
    const dashRes = proxy(dashReq);
    expect(dashRes.status).toBe(307);
    expect(dashRes.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fdashboard%2Fsettings%2Fusers",
    );

    const portalReq = new NextRequest("http://localhost:3000/portal");
    const portalRes = proxy(portalReq);
    expect(portalRes.status).toBe(307);
    expect(portalRes.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fportal",
    );

    const authedReq = new NextRequest("http://localhost:3000/dashboard", {
      headers: { cookie: "drotar.session_token=valid-token-value" },
    });
    const authedRes = proxy(authedReq);
    expect(authedRes.status).toBe(200);
  });
});
