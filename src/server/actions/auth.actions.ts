"use server";

import { headers } from "next/headers";
import { z } from "zod";
import {
  forgotPasswordSchema,
  loginSchema,
  registerCustomerSchema,
  resetPasswordSchema,
  verifyTwoFactorSchema,
} from "@/lib/validators/auth";
import { safeAction } from "@/server/action";
import {
  loginWithPassword,
  verifyTwoFactorLogin,
} from "@/server/services/auth.service";
import {
  completePasswordReset,
  requestPasswordReset,
  signOutCurrentSession,
} from "@/server/services/password-reset.service";
import { registerCustomerAccount } from "@/server/services/register.service";

const emptySchema = z.object({}).optional();

export const loginAction = safeAction({
  allowPublic: true,
  schema: loginSchema,
  handler: async ({ input, ip }) => {
    const requestHeaders = await headers();
    const userAgent = requestHeaders.get("user-agent");
    return loginWithPassword({
      email: input.email,
      password: input.password,
      ip,
      userAgent,
      requestHeaders,
    });
  },
});

export const verifyTwoFactorAction = safeAction({
  allowPublic: true,
  schema: verifyTwoFactorSchema,
  handler: async ({ input, ip }) => {
    const requestHeaders = await headers();
    const userAgent = requestHeaders.get("user-agent");
    return verifyTwoFactorLogin({
      code: input.code,
      isBackupCode: input.isBackupCode,
      ip,
      userAgent,
      requestHeaders,
    });
  },
});

export const forgotPasswordAction = safeAction({
  allowPublic: true,
  schema: forgotPasswordSchema,
  handler: async ({ input, ip }) => {
    const requestHeaders = await headers();
    return requestPasswordReset({
      email: input.email,
      ip,
      requestHeaders,
    });
  },
});

export const resetPasswordAction = safeAction({
  allowPublic: true,
  schema: resetPasswordSchema,
  handler: async ({ input, ip }) => {
    const requestHeaders = await headers();
    return completePasswordReset({
      token: input.token,
      newPassword: input.newPassword,
      ip,
      requestHeaders,
    });
  },
});

export const registerCustomerAction = safeAction({
  allowPublic: true,
  schema: registerCustomerSchema,
  handler: async ({ input, ip }) => {
    const requestHeaders = await headers();
    return registerCustomerAccount({
      input,
      ip,
      requestHeaders,
    });
  },
});

export const logoutAction = safeAction({
  schema: emptySchema,
  handler: async ({ user, ip }) => {
    if (!user) {
      return { ok: true as const };
    }
    const requestHeaders = await headers();
    await signOutCurrentSession({
      userId: user.id,
      ip,
      requestHeaders,
    });
    return { ok: true as const };
  },
});
