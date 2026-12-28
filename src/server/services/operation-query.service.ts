import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parseDateOnly, toDateOnlyString } from "@/lib/date";
import {
  getEffectiveOrganizationId,
  type SessionUser,
} from "@/server/dal/guards";
import { listActiveDroneOptions } from "@/server/services/fleet.service";
import {
  assertOperationActorAccess,
  OPERATION_PHOTO_OWNER_TYPE,
  serializeOperation,
  type OperationDTO,
  type OperationPhotoDTO,
  type OperationStatusValue,
} from "@/server/services/operation.service";
import { OPERATION_INCLUDE } from "@/server/services/operation-types";
import { listActiveChemicalStockOptions } from "@/server/services/stock.service";
import {
  getOrCreatePricingSettings,
  type CustomerPriceOverrideDTO,
  type PricingSettingsDTO,
} from "@/server/services/pricing.service";
import { getSignedFileUrl } from "@/server/services/storage.service";
import { getActivePreHarvestAlertsByFieldIds } from "@/server/services/spray-log.service";
import type { PreHarvestAlertDTO } from "@/lib/spray-log-math";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 50;

export interface OperationListParams {
  actor: SessionUser;
  page?: number;
  pageSize?: number;
  customerId?: string;
  operatorId?: string;
  status?: OperationStatusValue | "ALL";
  dateFrom?: string;
  dateTo?: string;
}

export interface OperationListResult {
  items: OperationDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listOperations(
  params: OperationListParams,
): Promise<OperationListResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(params.pageSize ?? DEFAULT_PAGE_SIZE)),
  );
  const isAdmin = params.actor.role === "ADMIN";
  const organizationId = getEffectiveOrganizationId(params.actor);

  const where: Prisma.SprayingOperationWhereInput = {
    organizationId,
    deletedAt: null,
  };

  if (!isAdmin) {
    // OPERATOR yalnizca kendine atanan operasyonlari gorebilir
    where.operatorId = params.actor.id;
  } else if (params.operatorId && params.operatorId !== "ALL") {
    where.operatorId = params.operatorId;
  }

  if (params.customerId && params.customerId !== "ALL") {
    where.customerId = params.customerId;
  }

  if (params.status && params.status !== "ALL") {
    where.status = params.status;
  }

  if (params.dateFrom || params.dateTo) {
    where.operationDate = {};
    if (params.dateFrom) {
      where.operationDate.gte = parseDateOnly(params.dateFrom);
    }
    if (params.dateTo) {
      where.operationDate.lte = parseDateOnly(params.dateTo);
    }
  }

  const [total, rows] = await Promise.all([
    db.sprayingOperation.count({ where }),
    db.sprayingOperation.findMany({
      where,
      orderBy: [{ operationDate: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: OPERATION_INCLUDE,
    }),
  ]);

  return {
    items: rows.map((row) => serializeOperation(row, isAdmin)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function listOperationPhotos(
  operationId: string,
  actor: SessionUser,
): Promise<OperationPhotoDTO[]> {
  const op = await db.sprayingOperation.findFirst({
    where: { id: operationId, deletedAt: null },
    select: { id: true, operatorId: true },
  });
  if (!op) return [];
  assertOperationActorAccess(op, actor);

  const assets = await db.fileAsset.findMany({
    where: {
      ownerType: OPERATION_PHOTO_OWNER_TYPE,
      ownerId: op.id,
      deletedAt: null,
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  const photos: OperationPhotoDTO[] = [];
  for (const asset of assets) {
    try {
      const signed = await getSignedFileUrl({
        fileId: asset.id,
        actor,
        canAccess: () => true,
      });
      const normalizedTag =
        asset.tag === "BEFORE" || asset.tag === "AFTER" ? asset.tag : null;
      photos.push({
        id: asset.id,
        url: signed.url,
        mime: asset.mime,
        tag: normalizedTag,
        createdAt: asset.createdAt.toISOString(),
      });
    } catch {
      // Depolama yapılandırılmamış ortamda (ör. yerel geliştirme) listeyi bozma
    }
  }

  return photos;
}

export interface OperationCustomerOption {
  id: string;
  fullName: string;
  region: string;
  fields: Array<{
    id: string;
    name: string;
    areaDecare: string;
    cropType: string;
    sensitiveNeighborNote: string | null;
    preHarvestAlert: PreHarvestAlertDTO | null;
  }>;
  priceOverrides: CustomerPriceOverrideDTO[];
}

export interface OperationOperatorOption {
  id: string;
  name: string;
  role: "ADMIN" | "OPERATOR";
}

export interface ApprovedAppointmentOption {
  id: string;
  customerId: string;
  customerName: string;
  fieldId: string | null;
  fieldName: string | null;
  date: string;
  estimatedDecare: string;
  serviceType: string;
  preferredNote: string | null;
}

export interface OperationFormOptions {
  customers: OperationCustomerOption[];
  operators: OperationOperatorOption[];
  drones: Array<{ id: string; name: string; model: string; serialNo: string }>;
  chemicalStocks: Array<{
    id: string;
    name: string;
    unitLabel: string;
    currentQuantity: string;
  }>;
  approvedAppointments: ApprovedAppointmentOption[];
  pricingSettings: PricingSettingsDTO | null;
}

export async function getOperationFormOptions(
  actor: SessionUser,
): Promise<OperationFormOptions> {
  const isAdmin = actor.role === "ADMIN";
  const organizationId = getEffectiveOrganizationId(actor);

  const [customers, operators, appointments, pricingSettings, drones, chemicalStocks] =
    await Promise.all([
      db.customer.findMany({
        where: {
          deletedAt: null,
          OR: [
            { organizationId },
            { appointments: { some: { organizationId, deletedAt: null } } },
          ],
        },
        orderBy: { fullName: "asc" },
        take: 200,
        select: {
          id: true,
          fullName: true,
          region: true,
          fields: {
            where: { deletedAt: null },
            orderBy: { name: "asc" },
            select: {
              id: true,
              name: true,
              areaDecare: true,
              cropType: true,
              sensitiveNeighborNote: true,
            },
          },
          priceOverrides: isAdmin
            ? {
                where: { deletedAt: null },
                orderBy: [{ validFrom: "desc" }, { createdAt: "desc" }],
                take: 20,
              }
            : false,
        },
      }),
      db.user.findMany({
        where: {
          organizationId,
          isActive: true,
          role: { in: ["ADMIN", "OPERATOR"] },
        },
        orderBy: { name: "asc" },
        take: 50,
        select: { id: true, name: true, role: true },
      }),
      isAdmin
        ? db.appointment.findMany({
            where: {
              organizationId,
              deletedAt: null,
              status: "APPROVED",
              customerId: { not: null },
              operation: { is: null },
            },
            orderBy: { date: "asc" },
            take: 100,
            select: {
              id: true,
              customerId: true,
              date: true,
              estimatedDecare: true,
              serviceType: true,
              preferredNote: true,
              customer: { select: { fullName: true } },
              fieldId: true,
              field: { select: { name: true } },
            },
          })
        : Promise.resolve([]),
      isAdmin ? getOrCreatePricingSettings() : Promise.resolve(null),
      isAdmin ? listActiveDroneOptions().catch(() => []) : Promise.resolve([]),
      isAdmin
        ? listActiveChemicalStockOptions().catch(() => [])
        : Promise.resolve([]),
    ]);

  const allFieldIds = customers.flatMap((c) => c.fields.map((f) => f.id));
  const preHarvestMap = await getActivePreHarvestAlertsByFieldIds(allFieldIds).catch(
    () => new Map<string, PreHarvestAlertDTO>(),
  );

  return {
    customers: customers.map((c) => ({
      id: c.id,
      fullName: c.fullName,
      region: c.region,
      fields: c.fields.map((f) => ({
        id: f.id,
        name: f.name,
        areaDecare: f.areaDecare.toFixed(2),
        cropType: f.cropType,
        sensitiveNeighborNote: f.sensitiveNeighborNote,
        preHarvestAlert: preHarvestMap.get(f.id) ?? null,
      })),
      priceOverrides:
        isAdmin && Array.isArray(c.priceOverrides)
          ? c.priceOverrides.map((o) => ({
              id: o.id,
              customerId: o.customerId,
              hourlyRate: o.hourlyRate ? o.hourlyRate.toFixed(2) : null,
              decareRate: o.decareRate ? o.decareRate.toFixed(2) : null,
              validFrom: toDateOnlyString(o.validFrom),
              validTo: o.validTo ? toDateOnlyString(o.validTo) : null,
              note: o.note ?? "",
              createdAt: o.createdAt.toISOString(),
            }))
          : [],
    })),
    operators: operators.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role === "ADMIN" ? "ADMIN" : "OPERATOR",
    })),
    approvedAppointments: appointments.flatMap((a) => {
      if (!a.customerId) return [];
      return [
        {
          id: a.id,
          customerId: a.customerId,
          customerName: a.customer?.fullName ?? "Müşteri",
          fieldId: a.fieldId,
          fieldName: a.field?.name ?? null,
          date: toDateOnlyString(a.date),
          estimatedDecare: a.estimatedDecare.toFixed(2),
          serviceType: a.serviceType,
          preferredNote: a.preferredNote,
        },
      ];
    }),
    drones,
    chemicalStocks,
    pricingSettings,
  };
}

export async function listCustomerOperationsSummary(
  customerId: string,
  includePricing: boolean,
): Promise<OperationDTO[]> {
  const rows = await db.sprayingOperation.findMany({
    where: { customerId, deletedAt: null },
    orderBy: [{ operationDate: "desc" }, { createdAt: "desc" }],
    take: 25,
    include: OPERATION_INCLUDE,
  });

  return rows.map((row) => serializeOperation(row, includePricing));
}
