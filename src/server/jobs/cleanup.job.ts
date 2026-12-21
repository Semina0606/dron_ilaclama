import { db } from "@/lib/db";

export interface CleanupJobResult {
  expiredRateLimitsDeleted: number;
  expiredVerificationsDeleted: number;
  expiredSessionsDeleted: number;
  expiredPortalInvitesDeleted: number;
}

export async function runCleanupJob(
  now: Date = new Date(),
): Promise<CleanupJobResult> {
  const [rateLimits, verifications, sessions, invites] = await Promise.all([
    db.rateLimit.deleteMany({
      where: { resetAt: { lt: now } },
    }),
    db.verification.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    db.session.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
    db.customerPortalInvite.deleteMany({
      where: { expiresAt: { lt: now } },
    }),
  ]);

  return {
    expiredRateLimitsDeleted: rateLimits.count,
    expiredVerificationsDeleted: verifications.count,
    expiredSessionsDeleted: sessions.count,
    expiredPortalInvitesDeleted: invites.count,
  };
}
