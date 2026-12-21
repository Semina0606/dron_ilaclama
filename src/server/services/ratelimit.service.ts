import crypto from "node:crypto";
import { db } from "@/lib/db";

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  remaining: number;
  resetAt: Date;
  retryAfterSec: number;
}

interface RateLimitRow {
  count: number;
  resetAt: Date;
}

export async function hit(
  key: string,
  limit: number,
  windowSec: number,
): Promise<RateLimitResult> {
  if (!key.trim()) {
    throw new Error("Rate limit anahtarı boş olamaz.");
  }
  if (limit < 1 || windowSec < 1) {
    throw new Error("Rate limit parametreleri pozitif olmalıdır.");
  }

  const now = new Date();
  const nextResetAt = new Date(now.getTime() + windowSec * 1000);
  const newId = crypto.randomUUID();

  const rows = await db.$queryRaw<RateLimitRow[]>`
    INSERT INTO "RateLimit" ("id", "key", "count", "resetAt", "createdAt", "updatedAt")
    VALUES (${newId}, ${key}, 1, ${nextResetAt}, ${now}, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimit"."resetAt" <= ${now} THEN 1
        ELSE "RateLimit"."count" + 1
      END,
      "resetAt" = CASE
        WHEN "RateLimit"."resetAt" <= ${now} THEN ${nextResetAt}
        ELSE "RateLimit"."resetAt"
      END,
      "updatedAt" = ${now}
    RETURNING "count", "resetAt"
  `;

  const row = rows[0];
  if (!row) {
    throw new Error("Rate limit kaydı güncellenemedi.");
  }

  const resetAt = new Date(row.resetAt);
  const allowed = row.count <= limit;
  const remaining = Math.max(0, limit - row.count);
  const retryAfterSec = allowed
    ? 0
    : Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / 1000));

  return {
    allowed,
    count: row.count,
    remaining,
    resetAt,
    retryAfterSec,
  };
}

export async function check(
  key: string,
  limit: number,
): Promise<RateLimitResult | null> {
  if (!key.trim() || limit < 1) {
    return null;
  }

  const row = await db.rateLimit.findUnique({
    where: { key },
    select: { count: true, resetAt: true },
  });

  if (!row) {
    return null;
  }

  const now = new Date();
  if (row.resetAt <= now) {
    return null;
  }

  const allowed = row.count < limit;
  const remaining = Math.max(0, limit - row.count);
  const retryAfterSec = allowed
    ? 0
    : Math.max(1, Math.ceil((row.resetAt.getTime() - now.getTime()) / 1000));

  return {
    allowed,
    count: row.count,
    remaining,
    resetAt: row.resetAt,
    retryAfterSec,
  };
}

export async function reset(key: string): Promise<void> {
  if (!key.trim()) {
    return;
  }
  await db.rateLimit.deleteMany({ where: { key } });
}
