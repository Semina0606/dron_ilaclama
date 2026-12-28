import { Prisma } from "@/generated/prisma/client";
import type { InAppNotificationType } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export interface InAppNotificationDTO {
  id: string;
  type: InAppNotificationType;
  title: string;
  body: string;
  href: string;
  readAt: string | null;
  createdAt: string;
}

export async function createInAppNotificationForUser(params: {
  organizationId?: string;
  userId: string;
  type: InAppNotificationType;
  title: string;
  body?: string;
  href: string;
  dedupeKey?: string;
}): Promise<{ created: boolean }> {
  try {
    await db.inAppNotification.create({
      data: {
        ...(params.organizationId ? { organizationId: params.organizationId } : {}),
        userId: params.userId,
        type: params.type,
        title: params.title.slice(0, 160),
        body: (params.body ?? "").slice(0, 400),
        href: params.href,
        dedupeKey: params.dedupeKey ?? null,
      },
    });
    return { created: true };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return { created: false };
    }
    throw err;
  }
}

export async function notifyStaffInApp(params: {
  organizationId?: string;
  roles?: ReadonlyArray<"ADMIN" | "OPERATOR">;
  type: InAppNotificationType;
  title: string;
  body?: string;
  href: string;
  dedupeKeyBase?: string;
}): Promise<number> {
  const roles = params.roles ?? ["ADMIN"];
  const users = await db.user.findMany({
    where: {
      isActive: true,
      role: { in: [...roles] },
      ...(params.organizationId ? { organizationId: params.organizationId } : {}),
    },
    select: { id: true },
    take: 50,
  });

  let created = 0;
  for (const user of users) {
    const dedupeKey = params.dedupeKeyBase
      ? `${params.dedupeKeyBase}:${user.id}`
      : undefined;
    const res = await createInAppNotificationForUser({
      organizationId: params.organizationId,
      userId: user.id,
      type: params.type,
      title: params.title,
      body: params.body,
      href: params.href,
      dedupeKey,
    });
    if (res.created) created += 1;
  }
  return created;
}

export async function listUserInAppNotifications(
  userId: string,
  limit = 20,
): Promise<InAppNotificationDTO[]> {
  const rows = await db.inAppNotification.findMany({
    where: { userId },
    orderBy: [{ readAt: "asc" }, { createdAt: "desc" }],
    take: Math.min(50, Math.max(1, limit)),
    select: {
      id: true,
      type: true,
      title: true,
      body: true,
      href: true,
      readAt: true,
      createdAt: true,
    },
  });

  return rows.map((r) => ({
    id: r.id,
    type: r.type,
    title: r.title,
    body: r.body,
    href: r.href,
    readAt: r.readAt ? r.readAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function countUnreadInAppNotifications(
  userId: string,
): Promise<number> {
  return db.inAppNotification.count({
    where: { userId, readAt: null },
  });
}

export async function markInAppNotificationRead(
  userId: string,
  notificationId: string,
): Promise<void> {
  await db.inAppNotification.updateMany({
    where: { id: notificationId, userId, readAt: null },
    data: { readAt: new Date() },
  });
}

export async function markAllInAppNotificationsRead(
  userId: string,
): Promise<number> {
  const res = await db.inAppNotification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return res.count;
}
