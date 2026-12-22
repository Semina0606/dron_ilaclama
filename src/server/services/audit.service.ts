import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { sanitizeForLog } from "@/server/services/logger";

export interface AuditLogInput {
  organizationId?: string | null;
  userId?: string | null;
  action: string;
  entity: string;
  entityId: string;
  oldData?: unknown;
  newData?: unknown;
  ip?: string | null;
}

function toJsonValue(
  value: unknown,
): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  return sanitizeForLog(value) as Prisma.InputJsonValue;
}

export async function logAudit(input: AuditLogInput): Promise<void> {
  await db.auditLog.create({
    data: {
      organizationId: input.organizationId ?? null,
      userId: input.userId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      oldData: toJsonValue(input.oldData),
      newData: toJsonValue(input.newData),
      ip: input.ip ?? null,
    },
  });
}
