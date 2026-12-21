import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parseDateOnly } from "@/lib/date";
import {
  buildGoogleMapsDirectionsUrl,
  buildSingleStopMapUrl,
  estimateHoursFromDecare,
  evaluateDayPlanCapacity,
  type DayPlanCapacityEvaluation,
} from "@/lib/day-plan-utils";
import type { SaveDayPlanInput } from "@/lib/validators/season-plan";
import { AppError } from "@/server/action";
import type { SessionUser } from "@/server/dal/guards";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import {
  OPERATION_INCLUDE,
  serializeOperation,
  type OperationDTO,
} from "@/server/services/operation-types";

export interface DayPlanStopItemDTO {
  key: string;
  appointmentId: string | null;
  operationId: string | null;
  sortOrder: number;
  customerId: string | null;
  customerName: string;
  region: string;
  fieldId: string | null;
  fieldName: string;
  cropType: string;
  timeSlot: "MORNING" | "NOON" | "AFTERNOON" | null;
  estimatedDecare: string;
  estimatedHours: string;
  lat: string | null;
  lng: string | null;
  locationText: string;
  mapUrl: string | null;
  sensitiveNeighborNote: string | null;
  operationStatus: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | null;
  operation: OperationDTO | null;
  notes: string;
}

export interface OperatorDayPlanDTO {
  planId: string | null;
  date: string;
  operatorId: string;
  operatorName: string;
  notes: string;
  stops: DayPlanStopItemDTO[];
  capacity: DayPlanCapacityEvaluation;
  routeMapUrl: string | null;
}

export interface DayPlanPageDataDTO {
  date: string;
  dailyCapacity: number;
  dailyMaxHours: string;
  operators: Array<{ id: string; name: string; role: "ADMIN" | "OPERATOR" }>;
  plans: OperatorDayPlanDTO[];
  unassignedStops: DayPlanStopItemDTO[];
}

export async function getDayPlanPageData(
  dateStr: string,
  actor: SessionUser,
): Promise<DayPlanPageDataDTO> {
  const isAdmin = actor.role === "ADMIN";
  const targetDate = parseDateOnly(dateStr);

  const [profile, operators, appointments, operations, existingPlans] =
    await Promise.all([
      getOrCreateBusinessProfile(),
      db.user.findMany({
        where: isAdmin
          ? { isActive: true, role: { in: ["ADMIN", "OPERATOR"] } }
          : { id: actor.id },
        orderBy: { name: "asc" },
        take: 50,
        select: { id: true, name: true, role: true },
      }),
      db.appointment.findMany({
        where: {
          date: targetDate,
          status: "APPROVED",
          deletedAt: null,
        },
        orderBy: [{ timeSlot: "asc" }, { createdAt: "asc" }],
        take: 100,
        include: {
          customer: { select: { id: true, fullName: true, region: true } },
          field: {
            select: {
              id: true,
              name: true,
              cropType: true,
              lat: true,
              lng: true,
              locationText: true,
              sensitiveNeighborNote: true,
            },
          },
          operation: { include: OPERATION_INCLUDE },
        },
      }),
      db.sprayingOperation.findMany({
        where: {
          operationDate: targetDate,
          status: { in: ["PLANNED", "IN_PROGRESS", "COMPLETED"] },
          deletedAt: null,
          ...(isAdmin ? {} : { operatorId: actor.id }),
        },
        orderBy: { createdAt: "asc" },
        take: 100,
        include: {
          ...OPERATION_INCLUDE,
          customer: { select: { id: true, fullName: true, region: true } },
          field: {
            select: {
              id: true,
              name: true,
              cropType: true,
              lat: true,
              lng: true,
              locationText: true,
              sensitiveNeighborNote: true,
            },
          },
        },
      }),
      db.dayPlan.findMany({
        where: {
          date: targetDate,
          ...(isAdmin ? {} : { operatorId: actor.id }),
        },
        select: {
          id: true,
          date: true,
          operatorId: true,
          notes: true,
          stops: {
            select: {
              id: true,
              appointmentId: true,
              operationId: true,
              sortOrder: true,
              estimatedHours: true,
              notes: true,
            },
            orderBy: { sortOrder: "asc" },
          },
        },
        take: 50,
      }),
    ]);

  // Tum durak adaylarini indeksle (randevu veya bagimsiz operasyon)
  const stopCandidateMap = new Map<string, DayPlanStopItemDTO>();
  const opIdToKey = new Map<string, string>();
  const apptIdToKey = new Map<string, string>();

  for (const appt of appointments) {
    const key = `appt:${appt.id}`;
    const decare = appt.operation
      ? appt.operation.sprayedDecare.toFixed(2)
      : appt.estimatedDecare.toFixed(2);
    const estHours = appt.operation
      ? appt.operation.durationHours.toFixed(2)
      : estimateHoursFromDecare(decare);
    const lat = appt.field?.lat ? appt.field.lat.toFixed(6) : null;
    const lng = appt.field?.lng ? appt.field.lng.toFixed(6) : null;
    const locationText = appt.field?.locationText ?? "";
    const region = appt.customer?.region || appt.leadRegion || "Bölgesiz";

    const item: DayPlanStopItemDTO = {
      key,
      appointmentId: appt.id,
      operationId: appt.operation?.id ?? null,
      sortOrder: 0,
      customerId: appt.customerId,
      customerName: appt.customer?.fullName ?? appt.leadFullName ?? "Müşteri",
      region,
      fieldId: appt.fieldId,
      fieldName: appt.field?.name ?? "Tarla belirtilmedi",
      cropType: appt.field?.cropType ?? "",
      timeSlot: appt.timeSlot,
      estimatedDecare: decare,
      estimatedHours: estHours,
      lat,
      lng,
      locationText,
      mapUrl: buildSingleStopMapUrl({ lat, lng, locationText, region }),
      sensitiveNeighborNote: appt.field?.sensitiveNeighborNote ?? null,
      operationStatus: appt.operation?.status ?? null,
      operation: appt.operation
        ? serializeOperation(appt.operation, isAdmin)
        : null,
      notes: appt.preferredNote ?? "",
    };

    stopCandidateMap.set(key, item);
    apptIdToKey.set(appt.id, key);
    if (appt.operation) opIdToKey.set(appt.operation.id, key);
  }

  for (const op of operations) {
    if (opIdToKey.has(op.id)) continue;
    const key = `op:${op.id}`;
    const decare = op.sprayedDecare.toFixed(2);
    const estHours = op.durationHours.toFixed(2);
    const lat = op.field.lat ? op.field.lat.toFixed(6) : null;
    const lng = op.field.lng ? op.field.lng.toFixed(6) : null;
    const locationText = op.field.locationText;
    const region = op.customer.region || "Bölgesiz";

    const item: DayPlanStopItemDTO = {
      key,
      appointmentId: op.appointmentId,
      operationId: op.id,
      sortOrder: 0,
      customerId: op.customerId,
      customerName: op.customer.fullName,
      region,
      fieldId: op.fieldId,
      fieldName: op.field.name,
      cropType: op.field.cropType,
      timeSlot: null,
      estimatedDecare: decare,
      estimatedHours: estHours,
      lat,
      lng,
      locationText,
      mapUrl: buildSingleStopMapUrl({ lat, lng, locationText, region }),
      sensitiveNeighborNote: op.field.sensitiveNeighborNote,
      operationStatus: op.status,
      operation: serializeOperation(op, isAdmin),
      notes: op.notes ?? "",
    };

    stopCandidateMap.set(key, item);
    opIdToKey.set(op.id, key);
  }

  const usedKeys = new Set<string>();
  const planByOperator = new Map(existingPlans.map((p) => [p.operatorId, p]));
  const dailyMaxHours = profile.dailyMaxHours.toFixed(2);

  const plans: OperatorDayPlanDTO[] = operators.map((opUser) => {
    const saved = planByOperator.get(opUser.id);
    const orderedStops: DayPlanStopItemDTO[] = [];

    if (saved) {
      for (const s of saved.stops) {
        const key =
          (s.appointmentId ? apptIdToKey.get(s.appointmentId) : undefined) ??
          (s.operationId ? opIdToKey.get(s.operationId) : undefined);
        if (!key || usedKeys.has(key)) continue;
        const base = stopCandidateMap.get(key);
        if (!base) continue;
        usedKeys.add(key);
        orderedStops.push({
          ...base,
          sortOrder: orderedStops.length,
          estimatedHours: s.estimatedHours
            ? s.estimatedHours.toFixed(2)
            : base.estimatedHours,
          notes: s.notes ?? base.notes,
        });
      }
    }

    // Operatore atanmis ama DayPlan'a henuz eklenmemis operasyonlari operator gorunumunde goster
    if (!isAdmin) {
      for (const op of operations) {
        if (op.operatorId !== opUser.id) continue;
        const key = opIdToKey.get(op.id);
        if (!key || usedKeys.has(key)) continue;
        const base = stopCandidateMap.get(key);
        if (!base) continue;
        usedKeys.add(key);
        orderedStops.push({ ...base, sortOrder: orderedStops.length });
      }
    }

    const capacity = evaluateDayPlanCapacity({
      stops: orderedStops,
      dailyCapacity: profile.dailyCapacity,
      dailyMaxHours,
    });

    return {
      planId: saved?.id ?? null,
      date: dateStr,
      operatorId: opUser.id,
      operatorName: opUser.name,
      notes: saved?.notes ?? "",
      stops: orderedStops,
      capacity,
      routeMapUrl: buildGoogleMapsDirectionsUrl(orderedStops),
    };
  });

  const unassignedStops: DayPlanStopItemDTO[] = isAdmin
    ? [...stopCandidateMap.values()]
        .filter((s) => !usedKeys.has(s.key))
        .sort((a, b) => a.region.localeCompare(b.region, "tr"))
    : [];

  return {
    date: dateStr,
    dailyCapacity: profile.dailyCapacity,
    dailyMaxHours,
    operators: operators.map((u) => ({
      id: u.id,
      name: u.name,
      role: u.role === "ADMIN" ? "ADMIN" : "OPERATOR",
    })),
    plans,
    unassignedStops,
  };
}

export async function saveDayPlanRecord(
  input: SaveDayPlanInput,
): Promise<{ planId: string; stopCount: number }> {
  const operator = await db.user.findFirst({
    where: {
      id: input.operatorId,
      isActive: true,
      role: { in: ["ADMIN", "OPERATOR"] },
    },
    select: { id: true },
  });
  if (!operator) {
    throw new AppError("VALIDATION", "Seçilen operatör aktif değil veya bulunamadı.");
  }

  const targetDate = parseDateOnly(input.date);

  const result = await db.$transaction(async (tx) => {
    const plan = await tx.dayPlan.upsert({
      where: {
        date_operatorId: {
          date: targetDate,
          operatorId: input.operatorId,
        },
      },
      create: {
        date: targetDate,
        operatorId: input.operatorId,
        notes: input.notes,
      },
      update: {
        notes: input.notes,
      },
      select: { id: true },
    });

    // Bu duraklar baska bir operatorun planinda varsa once oradan kaldir (unique kisiti)
    const apptIds = input.stops
      .map((s) => s.appointmentId)
      .filter((v): v is string => Boolean(v));
    const opIds = input.stops
      .map((s) => s.operationId)
      .filter((v): v is string => Boolean(v));

    if (apptIds.length > 0 || opIds.length > 0) {
      await tx.dayPlanStop.deleteMany({
        where: {
          OR: [
            ...(apptIds.length > 0 ? [{ appointmentId: { in: apptIds } }] : []),
            ...(opIds.length > 0 ? [{ operationId: { in: opIds } }] : []),
          ],
        },
      });
    }

    await tx.dayPlanStop.deleteMany({
      where: { dayPlanId: plan.id },
    });

    for (let idx = 0; idx < input.stops.length; idx += 1) {
      const s = input.stops[idx];
      if (!s) continue;
      await tx.dayPlanStop.create({
        data: {
          dayPlanId: plan.id,
          appointmentId: s.appointmentId ?? null,
          operationId: s.operationId ?? null,
          sortOrder: idx,
          estimatedHours: s.estimatedHours
            ? new Prisma.Decimal(s.estimatedHours)
            : null,
          notes: s.notes ?? null,
        },
      });

      if (s.operationId) {
        await tx.sprayingOperation.updateMany({
          where: {
            id: s.operationId,
            status: { in: ["PLANNED", "IN_PROGRESS"] },
            deletedAt: null,
          },
          data: { operatorId: input.operatorId },
        });
      }
    }

    return { planId: plan.id, stopCount: input.stops.length };
  });

  return result;
}
