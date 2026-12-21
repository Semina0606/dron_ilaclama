import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export interface AuditLogItemDTO {
  id: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  userRole: string | null;
  action: string;
  entity: string;
  entityId: string;
  oldData: unknown;
  newData: unknown;
  ip: string | null;
  createdAt: string;
}

export interface AuditLogListResult {
  items: AuditLogItemDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  actions: string[];
  entities: string[];
}

export interface ListAuditLogsParams {
  page?: number;
  pageSize?: number;
  action?: string;
  entity?: string;
  query?: string;
  from?: string;
  to?: string;
}

function parseBoundaryDate(
  value: string | undefined,
  endOfDay: boolean,
): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const iso = endOfDay
    ? `${value}T23:59:59.999+03:00`
    : `${value}T00:00:00.000+03:00`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export async function listAuditLogs(
  params: ListAuditLogsParams,
): Promise<AuditLogListResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(10, Math.floor(params.pageSize ?? 25)));
  const action = params.action?.trim() ?? "";
  const entity = params.entity?.trim() ?? "";
  const query = params.query?.trim() ?? "";
  const fromDate = parseBoundaryDate(params.from, false);
  const toDate = parseBoundaryDate(params.to, true);

  const where: Prisma.AuditLogWhereInput = {
    ...(action ? { action } : {}),
    ...(entity ? { entity } : {}),
    ...(fromDate || toDate
      ? {
          createdAt: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
    ...(query
      ? {
          OR: [
            { entityId: { contains: query, mode: "insensitive" } },
            { action: { contains: query, mode: "insensitive" } },
            { entity: { contains: query, mode: "insensitive" } },
            { ip: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, rows, actionRows, entityRows] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      select: {
        id: true,
        userId: true,
        action: true,
        entity: true,
        entityId: true,
        oldData: true,
        newData: true,
        ip: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.auditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
      take: 100,
    }),
    db.auditLog.findMany({
      distinct: ["entity"],
      select: { entity: true },
      orderBy: { entity: "asc" },
      take: 100,
    }),
  ]);

  const userIds = Array.from(
    new Set(
      rows
        .map((r) => r.userId)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );

  const users =
    userIds.length > 0
      ? await db.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, name: true, email: true, role: true },
        })
      : [];
  const userMap = new Map(users.map((u) => [u.id, u]));

  const items: AuditLogItemDTO[] = rows.map((row) => {
    const actor = row.userId ? userMap.get(row.userId) : undefined;
    return {
      id: row.id,
      userId: row.userId,
      userName: actor?.name ?? null,
      userEmail: actor?.email ?? null,
      userRole: actor?.role ?? null,
      action: row.action,
      entity: row.entity,
      entityId: row.entityId,
      oldData: row.oldData,
      newData: row.newData,
      ip: row.ip,
      createdAt: row.createdAt.toISOString(),
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    actions: actionRows.map((a) => a.action),
    entities: entityRows.map((e) => e.entity),
  };
}
