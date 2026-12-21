import { db } from "@/lib/db";
import { notifyStaffInApp } from "@/server/services/in-app-notification.service";
import { logger, maskPiiString, sanitizeForLog } from "@/server/services/logger";
import { sendSystemAlertEmail } from "@/server/services/mail.service";

export interface ErrorReportInput {
  referenceId: string;
  scope: string;
  error: unknown;
  context?: Record<string, unknown>;
}

export function buildSanitizedErrorPayload(input: ErrorReportInput) {
  const errName =
    input.error instanceof Error ? input.error.name : "UnknownError";
  const rawMessage =
    input.error instanceof Error ? input.error.message : String(input.error);

  return {
    service: "drotar",
    environment: process.env.NODE_ENV ?? "development",
    timestamp: new Date().toISOString(),
    referenceId: input.referenceId,
    scope: input.scope,
    error: {
      name: errName,
      message: maskPiiString(rawMessage).slice(0, 500),
    },
    context: input.context
      ? (sanitizeForLog(input.context) as Record<string, unknown>)
      : undefined,
  };
}

export async function reportServerError(
  input: ErrorReportInput,
): Promise<void> {
  const payload = buildSanitizedErrorPayload(input);
  logger.error(payload, "Sunucu hatası kaydedildi.");

  const webhookUrl = process.env.ERROR_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return;
  }

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
  } catch (webhookErr) {
    logger.warn(
      {
        referenceId: input.referenceId,
        errMessage:
          webhookErr instanceof Error ? webhookErr.message : String(webhookErr),
      },
      "Hata izleme webhook bildirimi gönderilemedi.",
    );
  }
}

export interface CronFailureAlertInput {
  date: string;
  failedJobs: string[];
  totalJobs: number;
  succeeded: number;
  failed: number;
}

export async function notifyCronFailure(
  input: CronFailureAlertInput,
): Promise<void> {
  if (input.failed <= 0) return;

  const jobListText = input.failedJobs.join(", ") || "bilinmeyen görev";
  const title = `Günlük cron hatası (${input.date})`;
  const body = `${input.failed}/${input.totalJobs} görev başarısız oldu: ${jobListText}`;

  try {
    await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "SYSTEM",
      title,
      body,
      href: "/dashboard/settings/audit-logs",
    });
  } catch (err) {
    logger.warn(
      { errMessage: err instanceof Error ? err.message : String(err) },
      "Cron hata içi bildirimi oluşturulamadı.",
    );
  }

  const alertEmail =
    process.env.CRON_ALERT_EMAIL?.trim() ||
    (
      await db.user
        .findFirst({
          where: { role: "ADMIN", isActive: true },
          select: { email: true },
          orderBy: { createdAt: "asc" },
        })
        .catch(() => null)
    )?.email;

  if (alertEmail) {
    try {
      await sendSystemAlertEmail({
        to: alertEmail,
        subject: `[DROTAR Uyarı] ${title}`,
        text: `${body}\n\nDetaylar için sunucu loglarını ve Denetim Kayıtları ekranını kontrol edin.`,
      });
    } catch (err) {
      logger.warn(
        { errMessage: err instanceof Error ? err.message : String(err) },
        "Cron hata uyarı e-postası gönderilemedi.",
      );
    }
  }

  const cronWebhook = process.env.CRON_ALERT_WEBHOOK_URL?.trim();
  if (cronWebhook) {
    try {
      await fetch(cronWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service: "drotar",
          event: "daily_cron_failed",
          date: input.date,
          failedJobs: input.failedJobs,
          failed: input.failed,
          totalJobs: input.totalJobs,
        }),
        signal: AbortSignal.timeout(4000),
      });
    } catch (err) {
      logger.warn(
        { errMessage: err instanceof Error ? err.message : String(err) },
        "Cron hata webhook uyarısı gönderilemedi.",
      );
    }
  }
}
