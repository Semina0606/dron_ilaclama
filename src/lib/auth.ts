import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins/two-factor";
import { db } from "@/lib/db";
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from "@/lib/validators/auth";
import { sendPasswordResetEmail } from "@/server/services/mail.service";

export const SESSION_IDLE_SECONDS = 60 * 60 * 8; // 8 saat boşta kalma süresi
export const SESSION_UPDATE_AGE_SECONDS = 60 * 15; // 15 dk aralıkla yenile
export const SESSION_ABSOLUTE_MAX_MS = 30 * 24 * 60 * 60 * 1000; // 30 gün mutlak üst sınır
export const RESET_TOKEN_TTL_SECONDS = 60 * 30; // 30 dakika tek kullanımlık

export const AUTH_COOKIE_PREFIX = "drotar";
export const SESSION_COOKIE_NAMES = [
  `__Secure-${AUTH_COOKIE_PREFIX}.session_token`,
  `${AUTH_COOKIE_PREFIX}.session_token`,
] as const;

const DEV_FALLBACK_SECRET =
  "drotar-local-development-secret-key-do-not-use-in-production-32";

function resolveAuthSecret(): string {
  const configured = process.env.BETTER_AUTH_SECRET?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "BETTER_AUTH_SECRET üretim ortamında zorunludur ve en az 32 karakter olmalıdır.",
    );
  }
  return DEV_FALLBACK_SECRET;
}

function resolveAppUrl(): string {
  return (process.env.APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

function createAuthInstance() {
  const isProd = process.env.NODE_ENV === "production";
  const baseURL = resolveAppUrl();

  return betterAuth({
    appName: "DROTAR",
    baseURL,
    secret: resolveAuthSecret(),
    database: prismaAdapter(db, {
      provider: "postgresql",
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      autoSignIn: false,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: MAX_PASSWORD_LENGTH,
      resetPasswordTokenExpiresIn: RESET_TOKEN_TTL_SECONDS,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, token }) {
        const resetUrl = `${resolveAppUrl()}/sifre-sifirla/${encodeURIComponent(token)}`;
        await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetUrl,
          expiresInMinutes: RESET_TOKEN_TTL_SECONDS / 60,
        });
      },
      async onPasswordReset({ user }) {
        await db.user.update({
          where: { id: user.id },
          data: { mustChangePassword: false },
        });
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "OPERATOR",
          input: false,
        },
        mustChangePassword: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
        isActive: {
          type: "boolean",
          required: false,
          defaultValue: true,
          input: false,
        },
      },
    },
    session: {
      expiresIn: SESSION_IDLE_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
      cookieCache: {
        enabled: false,
      },
    },
    advanced: {
      cookiePrefix: AUTH_COOKIE_PREFIX,
      useSecureCookies: isProd,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        path: "/",
      },
    },
    databaseHooks: {
      session: {
        update: {
          before: async (sessionData) => {
            if (!sessionData.expiresAt || !sessionData.id) {
              return { data: sessionData };
            }
            const existing = await db.session.findUnique({
              where: { id: sessionData.id },
              select: { createdAt: true },
            });
            if (!existing) {
              return { data: sessionData };
            }
            const absoluteDeadline = new Date(
              existing.createdAt.getTime() + SESSION_ABSOLUTE_MAX_MS,
            );
            const requestedExpiry = new Date(sessionData.expiresAt);
            const cappedExpiry =
              requestedExpiry > absoluteDeadline
                ? absoluteDeadline
                : requestedExpiry;
            return {
              data: {
                ...sessionData,
                expiresAt: cappedExpiry,
              },
            };
          },
        },
      },
    },
    plugins: [
      twoFactor({
        issuer: "DROTAR",
        skipVerificationOnEnable: false,
        twoFactorCookieMaxAge: 600,
        backupCodeOptions: {
          amount: 10,
          length: 10,
          storeBackupCodes: "encrypted",
        },
        accountLockout: {
          enabled: true,
          maxFailedAttempts: 5,
          durationSeconds: 900,
        },
      }),
      nextCookies(),
    ],
  });
}

type AuthInstance = ReturnType<typeof createAuthInstance>;

const globalForAuth = globalThis as unknown as {
  betterAuthInstance?: AuthInstance;
};

export function getAuth(): AuthInstance {
  if (!globalForAuth.betterAuthInstance) {
    globalForAuth.betterAuthInstance = createAuthInstance();
  }
  return globalForAuth.betterAuthInstance;
}

export type AuthSession = AuthInstance["$Infer"]["Session"];
