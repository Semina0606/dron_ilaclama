import { z } from "zod";

const postgresUrlSchema = z
  .string()
  .min(1, "DATABASE_URL zorunludur.")
  .refine(
    (val) => val.startsWith("postgres://") || val.startsWith("postgresql://"),
    "DATABASE_URL geçerli bir PostgreSQL bağlantı adresi olmalıdır.",
  );

export const serverEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  APP_URL: z.url().default("http://localhost:3000"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  DATABASE_URL: postgresUrlSchema,
  DIRECT_URL: postgresUrlSchema.optional(),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET en az 32 karakter olmalıdır.")
    .optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  MAIL_FROM: z.string().min(3).default("DROTAR <noreply@drotar.local>"),
  SEED_ADMIN_EMAIL: z.email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(10).optional(),
  SEED_ADMIN_NAME: z.string().min(2).optional(),
  S3_ENDPOINT: z.url().optional(),
  S3_REGION: z.string().min(1).default("auto"),
  S3_BUCKET: z.string().min(1).optional(),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
  CRON_SECRET: z.string().min(16).optional(),
  SMS_PROVIDER: z.enum(["console", "netgsm"]).default("console"),
  NETGSM_USERCODE: z.string().min(1).optional(),
  NETGSM_PASSWORD: z.string().min(1).optional(),
  NETGSM_MSGHEADER: z.string().min(1).optional(),
  SMS_WEBHOOK_SECRET: z.string().min(16).optional(),
  OPEN_METEO_API_KEY: z.string().min(1).optional(),
  OPEN_METEO_BASE_URL: z.url().optional(),
  MAINTENANCE_MODE: z.enum(["true", "false"]).default("false"),
  NEXT_PUBLIC_APP_URL: z.url().optional(),
  SENTRY_DSN: z.url().optional(),
  ERROR_WEBHOOK_URL: z.url().optional(),
  CRON_ALERT_EMAIL: z.email().optional(),
  CRON_ALERT_WEBHOOK_URL: z.url().optional(),
});

export const storageEnvSchema = z.object({
  S3_ENDPOINT: z.url("S3_ENDPOINT geçerli bir URL olmalıdır."),
  S3_REGION: z.string().min(1).default("auto"),
  S3_BUCKET: z.string().min(1, "S3_BUCKET zorunludur."),
  S3_ACCESS_KEY_ID: z.string().min(1, "S3_ACCESS_KEY_ID zorunludur."),
  S3_SECRET_ACCESS_KEY: z.string().min(1, "S3_SECRET_ACCESS_KEY zorunludur."),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type StorageEnv = z.infer<typeof storageEnvSchema>;

function formatEnvErrors(issues: z.core.$ZodIssue[]): string {
  return issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
}

export function parseServerEnv(
  source: NodeJS.ProcessEnv = process.env,
): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `Geçersiz veya eksik ortam değişkenleri: ${formatEnvErrors(result.error.issues)}`,
    );
  }
  return result.data;
}

export function parseStorageEnv(
  source: NodeJS.ProcessEnv = process.env,
): StorageEnv {
  const result = storageEnvSchema.safeParse(source);
  if (!result.success) {
    throw new Error(
      `Depolama ortam değişkenleri eksik veya geçersiz: ${formatEnvErrors(result.error.issues)}`,
    );
  }
  return result.data;
}

let cachedEnv: ServerEnv | null = null;

export function getEnv(): ServerEnv {
  if (!cachedEnv) {
    cachedEnv = parseServerEnv();
  }
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}
