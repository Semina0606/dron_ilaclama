import { headers } from "next/headers";
import { getAuth, SESSION_ABSOLUTE_MAX_MS } from "@/lib/auth";
import { db } from "@/lib/db";

export const ROLES = ["ADMIN", "OPERATOR", "CUSTOMER"] as const;
export type Role = (typeof ROLES)[number];

export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  role: Role;
  organizationId?: string;
  sessionId?: string;
  mustChangePassword?: boolean;
  twoFactorEnabled?: boolean;
  customerId?: string | null;
}

export const DEFAULT_ORGANIZATION_ID = "org_default_drotar";

export function getEffectiveOrganizationId(
  user?: Pick<SessionUser, "organizationId"> | null,
): string {
  return user?.organizationId?.trim() || DEFAULT_ORGANIZATION_ID;
}

export class AuthError extends Error {
  readonly code: "UNAUTHENTICATED" | "FORBIDDEN";

  constructor(code: "UNAUTHENTICATED" | "FORBIDDEN", message?: string) {
    super(
      message ??
        (code === "UNAUTHENTICATED"
          ? "Bu işlem için oturum açmanız gerekiyor."
          : "Bu işlem için yetkiniz bulunmuyor."),
    );
    this.name = "AuthError";
    this.code = code;
  }
}

export function getHomePathForRole(role: Role): "/dashboard" | "/portal" {
  return role === "CUSTOMER" ? "/portal" : "/dashboard";
}

export function isMaintenanceMode(): boolean {
  return process.env.MAINTENANCE_MODE === "true";
}

export type CustomerIdResolver = (userId: string) => Promise<string | null>;

let registeredCustomerIdResolver: CustomerIdResolver | null = null;

/**
 * Faz 4'te Customer modeli eklendiğinde `Customer.userId = user.id` sorgusunu bağlamak için kullanılır.
 */
export function registerCustomerIdResolver(
  resolver: CustomerIdResolver | null,
): void {
  registeredCustomerIdResolver = resolver;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  let hdrs: Headers;
  try {
    hdrs = await headers();
  } catch {
    return null;
  }

  let sessionResult: Awaited<
    ReturnType<ReturnType<typeof getAuth>["api"]["getSession"]>
  >;
  try {
    sessionResult = await getAuth().api.getSession({
      headers: hdrs,
    });
  } catch {
    return null;
  }

  if (!sessionResult?.session || !sessionResult.user) {
    return null;
  }

  const sessionCreatedAt = new Date(sessionResult.session.createdAt).getTime();
  if (Date.now() - sessionCreatedAt > SESSION_ABSOLUTE_MAX_MS) {
    await db.session
      .deleteMany({ where: { id: sessionResult.session.id } })
      .catch(() => undefined);
    return null;
  }

  const dbUser = await db.user.findUnique({
    where: { id: sessionResult.user.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      organizationId: true,
      isActive: true,
      mustChangePassword: true,
      twoFactorEnabled: true,
    },
  });

  if (!dbUser || !dbUser.isActive) {
    await db.session
      .deleteMany({ where: { id: sessionResult.session.id } })
      .catch(() => undefined);
    return null;
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: dbUser.role,
    organizationId: dbUser.organizationId,
    sessionId: sessionResult.session.id,
    mustChangePassword: dbUser.mustChangePassword,
    twoFactorEnabled: dbUser.twoFactorEnabled,
    customerId: null,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("UNAUTHENTICATED");
  }
  if (isMaintenanceMode() && user.role !== "ADMIN") {
    throw new AuthError(
      "FORBIDDEN",
      "Sistem şu anda planlı bakım modundadır. Lütfen daha sonra tekrar deneyin.",
    );
  }
  return user;
}

export async function requireRole(
  allowedRoles: readonly Role[],
): Promise<SessionUser> {
  const user = await requireUser();
  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("FORBIDDEN");
  }
  return user;
}

export async function resolveCustomerIdByUserId(
  userId: string,
): Promise<string | null> {
  const customer = await db.customer.findFirst({
    where: { userId, deletedAt: null },
    select: { id: true },
  });
  return customer?.id ?? null;
}

export async function requireCustomerId(
  resolver: CustomerIdResolver | null = registeredCustomerIdResolver,
): Promise<{ user: SessionUser; customerId: string }> {
  const user = await requireRole(["CUSTOMER"]);
  const activeResolver = resolver ?? resolveCustomerIdByUserId;
  const resolved = await activeResolver(user.id);

  if (!resolved) {
    throw new AuthError(
      "FORBIDDEN",
      "Hesabınıza bağlı bir müşteri kaydı bulunamadı.",
    );
  }

  return { user: { ...user, customerId: resolved }, customerId: resolved };
}

export async function assertCustomerAccess(
  targetCustomerId: string,
  resolver: CustomerIdResolver | null = registeredCustomerIdResolver,
): Promise<{ user: SessionUser; customerId: string }> {
  const context = await requireCustomerId(resolver);
  if (context.customerId !== targetCustomerId) {
    throw new AuthError(
      "FORBIDDEN",
      "Bu müşteri kaydına erişim yetkiniz bulunmuyor.",
    );
  }
  return context;
}
