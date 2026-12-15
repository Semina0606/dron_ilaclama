import QRCode from "qrcode";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppError } from "@/server/action";
import { logAudit } from "@/server/services/audit.service";

export interface ActiveSessionItem {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface TwoFactorSetupPayload {
  qrCodeDataUrl: string;
  totpUri: string;
  manualKey: string;
  backupCodes: string[];
}

function extractTotpSecret(totpUri: string): string {
  try {
    const parsed = new URL(totpUri);
    return parsed.searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

export async function changeOwnPassword(params: {
  userId: string;
  currentPassword: string;
  newPassword: string;
  currentSessionId: string;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<void> {
  try {
    await getAuth().api.changePassword({
      body: {
        currentPassword: params.currentPassword,
        newPassword: params.newPassword,
        revokeOtherSessions: true,
      },
      headers: params.requestHeaders,
    });
  } catch {
    throw new AppError("VALIDATION", "Mevcut şifreniz hatalı.");
  }

  await db.$transaction([
    db.user.update({
      where: { id: params.userId },
      data: { mustChangePassword: false },
    }),
    db.session.deleteMany({
      where: {
        userId: params.userId,
        id: { not: params.currentSessionId },
      },
    }),
  ]);

  await logAudit({
    userId: params.userId,
    action: "PASSWORD_CHANGED",
    entity: "User",
    entityId: params.userId,
    newData: { otherSessionsRevoked: true },
    ip: params.ip,
  });
}

export async function startTwoFactorSetup(params: {
  userId: string;
  password: string;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<TwoFactorSetupPayload> {
  let result: { totpURI?: string; backupCodes?: string[] };
  try {
    result = (await getAuth().api.enableTwoFactor({
      body: {
        password: params.password,
        issuer: "DROTAR",
      },
      headers: params.requestHeaders,
    })) as { totpURI?: string; backupCodes?: string[] };
  } catch {
    throw new AppError(
      "VALIDATION",
      "Şifre doğrulanamadı. 2FA kurulumu başlatılamadı.",
    );
  }

  if (!result.totpURI || !result.backupCodes) {
    throw new AppError("CONFLICT", "2FA kurulum bilgisi oluşturulamadı.");
  }

  const qrCodeDataUrl = await QRCode.toDataURL(result.totpURI, {
    width: 220,
    margin: 1,
    errorCorrectionLevel: "M",
  });

  await logAudit({
    userId: params.userId,
    action: "TWO_FACTOR_SETUP_STARTED",
    entity: "User",
    entityId: params.userId,
    ip: params.ip,
  });

  return {
    qrCodeDataUrl,
    totpUri: result.totpURI,
    manualKey: extractTotpSecret(result.totpURI),
    backupCodes: result.backupCodes,
  };
}

export async function confirmTwoFactorSetup(params: {
  userId: string;
  code: string;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<void> {
  try {
    await getAuth().api.verifyTOTP({
      body: { code: params.code },
      headers: params.requestHeaders,
    });
  } catch {
    throw new AppError(
      "VALIDATION",
      "Doğrulama kodu geçersiz. Uygulamadaki güncel 6 haneli kodu girin.",
    );
  }

  await logAudit({
    userId: params.userId,
    action: "TWO_FACTOR_ENABLED",
    entity: "User",
    entityId: params.userId,
    ip: params.ip,
  });
}

export async function disableTwoFactor(params: {
  userId: string;
  password: string;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<void> {
  try {
    await getAuth().api.disableTwoFactor({
      body: { password: params.password },
      headers: params.requestHeaders,
    });
  } catch {
    throw new AppError(
      "VALIDATION",
      "Şifre doğrulanamadı. 2FA devre dışı bırakılamadı.",
    );
  }

  await logAudit({
    userId: params.userId,
    action: "TWO_FACTOR_DISABLED",
    entity: "User",
    entityId: params.userId,
    ip: params.ip,
  });
}

export async function listActiveSessions(params: {
  userId: string;
  currentSessionId: string;
}): Promise<ActiveSessionItem[]> {
  const now = new Date();
  const sessions = await db.session.findMany({
    where: {
      userId: params.userId,
      expiresAt: { gt: now },
    },
    select: {
      id: true,
      ipAddress: true,
      userAgent: true,
      createdAt: true,
      updatedAt: true,
      expiresAt: true,
    },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });

  return sessions.map((session) => ({
    id: session.id,
    ipAddress: session.ipAddress,
    userAgent: session.userAgent,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    isCurrent: session.id === params.currentSessionId,
  }));
}

export async function revokeOtherUserSessions(params: {
  userId: string;
  currentSessionId: string;
  ip: string | null;
}): Promise<{ revokedCount: number }> {
  const deleted = await db.session.deleteMany({
    where: {
      userId: params.userId,
      id: { not: params.currentSessionId },
    },
  });

  await logAudit({
    userId: params.userId,
    action: "SESSIONS_REVOKED_OTHERS",
    entity: "Session",
    entityId: params.userId,
    newData: { revokedCount: deleted.count },
    ip: params.ip,
  });

  return { revokedCount: deleted.count };
}

export async function revokeSingleUserSession(params: {
  userId: string;
  sessionId: string;
  currentSessionId: string;
  ip: string | null;
}): Promise<void> {
  if (params.sessionId === params.currentSessionId) {
    throw new AppError(
      "VALIDATION",
      "Aktif oturumu buradan kapatamazsınız. Çıkış Yap butonunu kullanın.",
    );
  }

  const deleted = await db.session.deleteMany({
    where: {
      id: params.sessionId,
      userId: params.userId,
    },
  });

  if (deleted.count === 0) {
    throw new AppError("NOT_FOUND", "Oturum bulunamadı.");
  }

  await logAudit({
    userId: params.userId,
    action: "SESSION_REVOKED",
    entity: "Session",
    entityId: params.sessionId,
    ip: params.ip,
  });
}
