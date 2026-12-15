import { hashPassword, verifyPassword } from "better-auth/crypto";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppError } from "@/server/action";
import { getHomePathForRole, type Role } from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { logger, maskPiiString } from "@/server/services/logger";
import { sendNewDeviceLoginEmail } from "@/server/services/mail.service";
import * as ratelimit from "@/server/services/ratelimit.service";

export const INVALID_CREDENTIALS_MESSAGE =
  "E-posta adresi veya şifre hatalı.";
export const LOGIN_RATE_LIMIT = 5;
export const LOGIN_RATE_WINDOW_SEC = 900;
export const TWO_FACTOR_RATE_LIMIT = 5;
export const TWO_FACTOR_RATE_WINDOW_SEC = 900;

let cachedDummyHash: string | null = null;

async function getDummyPasswordHash(): Promise<string> {
  if (!cachedDummyHash) {
    cachedDummyHash = await hashPassword("drotar-timing-defense-dummy-secret");
  }
  return cachedDummyHash;
}

export function formatRateLimitMessage(retryAfterSec: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return `Çok fazla hatalı deneme. Lütfen ${minutes} dakika sonra tekrar deneyin.`;
}

function buildLoginRateKey(ip: string | null, email: string): string {
  const normalizedIp = (ip?.trim() || "unknown").toLowerCase();
  return `login:${normalizedIp}:${email.trim().toLowerCase()}`;
}

function buildTwoFactorRateKey(ip: string | null): string {
  const normalizedIp = (ip?.trim() || "unknown").toLowerCase();
  return `2fa:${normalizedIp}`;
}

function parseRole(role: string): Role {
  if (role === "ADMIN" || role === "OPERATOR" || role === "CUSTOMER") {
    return role;
  }
  return "OPERATOR";
}

async function notifyIfNewDevice(params: {
  userId: string;
  email: string;
  name: string;
  ip: string | null;
  userAgent: string | null;
}): Promise<void> {
  try {
    const previousSessions = await db.session.findMany({
      where: { userId: params.userId },
      select: { ipAddress: true, userAgent: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    // İlk oturumda ya da mevcut oturumlarda aynı IP+UA varsa uyarı gönderme
    if (previousSessions.length <= 1) {
      return;
    }

    const priorSessions = previousSessions.slice(1);
    const known = priorSessions.some(
      (s) =>
        (s.ipAddress ?? null) === params.ip &&
        (s.userAgent ?? null) === params.userAgent,
    );

    if (!known) {
      await sendNewDeviceLoginEmail({
        to: params.email,
        name: params.name,
        ipAddress: params.ip,
        userAgent: params.userAgent,
        loginAt: new Date(),
      });
    }
  } catch (err) {
    logger.warn(
      { errName: err instanceof Error ? err.name : "UnknownError" },
      "Yeni cihaz bildirimi kontrolü başarısız oldu.",
    );
  }
}

export interface LoginResult {
  requiresTwoFactor: boolean;
  redirectTo?: string;
  mustChangePassword?: boolean;
}

export async function loginWithPassword(params: {
  email: string;
  password: string;
  ip: string | null;
  userAgent: string | null;
  requestHeaders: Headers;
}): Promise<LoginResult> {
  const email = params.email.trim().toLowerCase();
  const maskedEmail = maskPiiString(email);
  const rateKey = buildLoginRateKey(params.ip, email);

  const existingLimit = await ratelimit.check(rateKey, LOGIN_RATE_LIMIT);
  if (existingLimit && !existingLimit.allowed) {
    await logAudit({
      action: "LOGIN_FAILED",
      entity: "User",
      entityId: maskedEmail,
      newData: { email: maskedEmail, reason: "RATE_LIMITED" },
      ip: params.ip,
    });
    throw new AppError(
      "RATE_LIMITED",
      formatRateLimitMessage(existingLimit.retryAfterSec),
      { retryAfterSec: existingLimit.retryAfterSec },
    );
  }

  const user = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      twoFactorEnabled: true,
      accounts: {
        where: { providerId: "credential" },
        select: { password: true },
        take: 1,
      },
    },
  });

  const credentialPassword = user?.accounts[0]?.password ?? null;

  if (!user || !user.isActive || !credentialPassword) {
    const dummyHash = await getDummyPasswordHash();
    await verifyPassword({ hash: dummyHash, password: params.password });

    const hitResult = await ratelimit.hit(
      rateKey,
      LOGIN_RATE_LIMIT,
      LOGIN_RATE_WINDOW_SEC,
    );
    await logAudit({
      userId: user?.id ?? null,
      action: "LOGIN_FAILED",
      entity: "User",
      entityId: user?.id ?? maskedEmail,
      newData: { email: maskedEmail },
      ip: params.ip,
    });

    if (!hitResult.allowed || hitResult.count >= LOGIN_RATE_LIMIT) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((hitResult.resetAt.getTime() - Date.now()) / 1000),
      );
      throw new AppError(
        "RATE_LIMITED",
        formatRateLimitMessage(retryAfterSec),
        { retryAfterSec },
      );
    }

    throw new AppError("UNAUTHENTICATED", INVALID_CREDENTIALS_MESSAGE);
  }

  let signInResult: Record<string, unknown>;
  try {
    signInResult = (await getAuth().api.signInEmail({
      body: { email, password: params.password },
      headers: params.requestHeaders,
    })) as Record<string, unknown>;
  } catch {
    const hitResult = await ratelimit.hit(
      rateKey,
      LOGIN_RATE_LIMIT,
      LOGIN_RATE_WINDOW_SEC,
    );
    await logAudit({
      userId: user.id,
      action: "LOGIN_FAILED",
      entity: "User",
      entityId: user.id,
      newData: { email: maskedEmail },
      ip: params.ip,
    });

    if (!hitResult.allowed || hitResult.count >= LOGIN_RATE_LIMIT) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((hitResult.resetAt.getTime() - Date.now()) / 1000),
      );
      throw new AppError(
        "RATE_LIMITED",
        formatRateLimitMessage(retryAfterSec),
        { retryAfterSec },
      );
    }

    throw new AppError("UNAUTHENTICATED", INVALID_CREDENTIALS_MESSAGE);
  }

  await ratelimit.reset(rateKey);

  if (signInResult.twoFactorRedirect === true) {
    return { requiresTwoFactor: true };
  }

  await logAudit({
    userId: user.id,
    action: "LOGIN",
    entity: "User",
    entityId: user.id,
    newData: { role: user.role },
    ip: params.ip,
  });

  await notifyIfNewDevice({
    userId: user.id,
    email: user.email,
    name: user.name,
    ip: params.ip,
    userAgent: params.userAgent,
  });

  return {
    requiresTwoFactor: false,
    redirectTo: getHomePathForRole(parseRole(user.role)),
    mustChangePassword: user.mustChangePassword,
  };
}

export async function verifyTwoFactorLogin(params: {
  code: string;
  isBackupCode: boolean;
  ip: string | null;
  userAgent: string | null;
  requestHeaders: Headers;
}): Promise<{ redirectTo: string; mustChangePassword: boolean }> {
  const rateKey = buildTwoFactorRateKey(params.ip);
  const existingLimit = await ratelimit.check(rateKey, TWO_FACTOR_RATE_LIMIT);
  if (existingLimit && !existingLimit.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      formatRateLimitMessage(existingLimit.retryAfterSec),
      { retryAfterSec: existingLimit.retryAfterSec },
    );
  }

  let verifiedUserId: string | null = null;
  try {
    const auth = getAuth();
    const res = params.isBackupCode
      ? await auth.api.verifyBackupCode({
          body: { code: params.code },
          headers: params.requestHeaders,
        })
      : await auth.api.verifyTOTP({
          body: { code: params.code },
          headers: params.requestHeaders,
        });

    const userObj = (res as { user?: { id?: string } } | null)?.user;
    verifiedUserId = userObj?.id ?? null;
  } catch {
    const hitResult = await ratelimit.hit(
      rateKey,
      TWO_FACTOR_RATE_LIMIT,
      TWO_FACTOR_RATE_WINDOW_SEC,
    );
    await logAudit({
      action: "LOGIN_2FA_FAILED",
      entity: "TwoFactor",
      entityId: params.ip ?? "unknown",
      newData: { method: params.isBackupCode ? "backup_code" : "totp" },
      ip: params.ip,
    });

    if (!hitResult.allowed || hitResult.count >= TWO_FACTOR_RATE_LIMIT) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((hitResult.resetAt.getTime() - Date.now()) / 1000),
      );
      throw new AppError(
        "RATE_LIMITED",
        formatRateLimitMessage(retryAfterSec),
        { retryAfterSec },
      );
    }

    throw new AppError(
      "UNAUTHENTICATED",
      params.isBackupCode
        ? "Yedek kod geçersiz veya daha önce kullanılmış."
        : "Doğrulama kodu geçersiz. Lütfen tekrar deneyin.",
    );
  }

  await ratelimit.reset(rateKey);

  if (!verifiedUserId) {
    throw new AppError(
      "UNAUTHENTICATED",
      "İki adımlı doğrulama tamamlanamadı. Lütfen yeniden giriş yapın.",
    );
  }

  const user = await db.user.findUnique({
    where: { id: verifiedUserId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
    },
  });

  if (!user || !user.isActive) {
    throw new AppError("UNAUTHENTICATED", INVALID_CREDENTIALS_MESSAGE);
  }

  await logAudit({
    userId: user.id,
    action: "LOGIN_2FA",
    entity: "User",
    entityId: user.id,
    newData: {
      role: user.role,
      method: params.isBackupCode ? "backup_code" : "totp",
    },
    ip: params.ip,
  });

  await notifyIfNewDevice({
    userId: user.id,
    email: user.email,
    name: user.name,
    ip: params.ip,
    userAgent: params.userAgent,
  });

  return {
    redirectTo: getHomePathForRole(parseRole(user.role)),
    mustChangePassword: user.mustChangePassword,
  };
}
