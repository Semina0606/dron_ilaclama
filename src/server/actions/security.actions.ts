"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import {
  changePasswordSchema,
  passwordConfirmSchema,
  totpCodeSchema,
} from "@/lib/validators/auth";
import { AppError, safeAction } from "@/server/action";
import {
  changeOwnPassword,
  confirmTwoFactorSetup,
  disableTwoFactor,
  revokeOtherUserSessions,
  revokeSingleUserSession,
  startTwoFactorSetup,
} from "@/server/services/security.service";

const sessionIdSchema = z.object({
  sessionId: z.string().trim().min(1, "Oturum kimliği eksik."),
});

const emptySchema = z.object({}).optional();

function requireSessionId(sessionId?: string): string {
  if (!sessionId) {
    throw new AppError("UNAUTHENTICATED", "Aktif oturum bulunamadı.");
  }
  return sessionId;
}

export const changePasswordAction = safeAction({
  schema: changePasswordSchema,
  handler: async ({ input, user, ip }) => {
    const requestHeaders = await headers();
    await changeOwnPassword({
      userId: user!.id,
      currentPassword: input.currentPassword,
      newPassword: input.newPassword,
      currentSessionId: requireSessionId(user!.sessionId),
      ip,
      requestHeaders,
    });
    revalidatePath("/dashboard/settings/security");
    return { ok: true as const };
  },
});

export const startTwoFactorAction = safeAction({
  schema: passwordConfirmSchema,
  handler: async ({ input, user, ip }) => {
    const requestHeaders = await headers();
    return startTwoFactorSetup({
      userId: user!.id,
      password: input.password,
      ip,
      requestHeaders,
    });
  },
});

export const confirmTwoFactorAction = safeAction({
  schema: totpCodeSchema,
  handler: async ({ input, user, ip }) => {
    const requestHeaders = await headers();
    await confirmTwoFactorSetup({
      userId: user!.id,
      code: input.code,
      ip,
      requestHeaders,
    });
    revalidatePath("/dashboard/settings/security");
    return { ok: true as const };
  },
});

export const disableTwoFactorAction = safeAction({
  schema: passwordConfirmSchema,
  handler: async ({ input, user, ip }) => {
    const requestHeaders = await headers();
    await disableTwoFactor({
      userId: user!.id,
      password: input.password,
      ip,
      requestHeaders,
    });
    revalidatePath("/dashboard/settings/security");
    return { ok: true as const };
  },
});

export const revokeSessionAction = safeAction({
  schema: sessionIdSchema,
  handler: async ({ input, user, ip }) => {
    await revokeSingleUserSession({
      userId: user!.id,
      sessionId: input.sessionId,
      currentSessionId: requireSessionId(user!.sessionId),
      ip,
    });
    revalidatePath("/dashboard/settings/security");
    return { ok: true as const };
  },
});

export const revokeOtherSessionsAction = safeAction({
  schema: emptySchema,
  handler: async ({ user, ip }) => {
    const result = await revokeOtherUserSessions({
      userId: user!.id,
      currentSessionId: requireSessionId(user!.sessionId),
      ip,
    });
    revalidatePath("/dashboard/settings/security");
    return result;
  },
});
