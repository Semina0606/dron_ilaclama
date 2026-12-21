import { getAuth } from "@/lib/auth";
import { AppError } from "@/server/action";
import { logAudit } from "@/server/services/audit.service";
import * as ratelimit from "@/server/services/ratelimit.service";

export const PASSWORD_RESET_SENT_MESSAGE =
  "Bu e-posta adresine kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi.";

export async function requestPasswordReset(params: {
  email: string;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<{ message: string }> {
  const email = params.email.trim().toLowerCase();
  const rateKey = `pwdreset:${(params.ip ?? "unknown").toLowerCase()}:${email}`;
  const hitResult = await ratelimit.hit(rateKey, 5, 900);

  if (!hitResult.allowed) {
    return { message: PASSWORD_RESET_SENT_MESSAGE };
  }

  try {
    await getAuth().api.requestPasswordReset({
      body: { email },
      headers: params.requestHeaders,
    });
  } catch {
    // E-posta var/yok bilgisini asla sızdırma
  }

  return { message: PASSWORD_RESET_SENT_MESSAGE };
}

export async function completePasswordReset(params: {
  token: string;
  newPassword: string;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<{ ok: true }> {
  try {
    await getAuth().api.resetPassword({
      body: {
        token: params.token,
        newPassword: params.newPassword,
      },
      headers: params.requestHeaders,
    });
  } catch {
    throw new AppError(
      "VALIDATION",
      "Şifre sıfırlama bağlantısı geçersiz veya süresi dolmuş.",
    );
  }

  await logAudit({
    action: "PASSWORD_RESET",
    entity: "User",
    entityId: "password-reset",
    ip: params.ip,
  });

  return { ok: true };
}

export async function signOutCurrentSession(params: {
  userId: string;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<void> {
  await getAuth().api.signOut({
    headers: params.requestHeaders,
  });
  await logAudit({
    userId: params.userId,
    action: "LOGOUT",
    entity: "User",
    entityId: params.userId,
    ip: params.ip,
  });
}
