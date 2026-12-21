import Decimal from "decimal.js";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  getIstanbulTodayString,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import { diffDaysDateOnly } from "@/lib/finance-math";
import type {
  CreateBatteryInput,
  CreateDroneInput,
  CreateMaintenanceLogInput,
  UpdateBatteryInput,
  UpdateDroneInput,
} from "@/lib/validators/inventory";
import { AppError } from "@/server/action";

export interface DroneDTO {
  id: string;
  name: string;
  model: string;
  serialNo: string;
  totalFlightHours: string;
  lastMaintenanceAt: string | null;
  nextMaintenanceHours: string;
  maintenanceWarnBeforeHours: string;
  hoursUntilMaintenance: string;
  maintenanceAlert: "OK" | "DUE_SOON" | "OVERDUE";
  status: "ACTIVE" | "MAINTENANCE" | "RETIRED";
  pilotLicenseExpiry: string | null;
  insuranceExpiry: string | null;
  notes: string;
  batteryCount: number;
}

export interface BatteryDTO {
  id: string;
  code: string;
  droneId: string | null;
  droneName: string | null;
  cycleCount: number;
  maxCycles: number;
  healthPercent: number;
  status: "ACTIVE" | "MAINTENANCE" | "RETIRED";
  lastCheckedAt: string | null;
  notes: string;
  needsAttention: boolean;
}

export interface MaintenanceLogDTO {
  id: string;
  droneId: string | null;
  droneName: string | null;
  batteryId: string | null;
  batteryCode: string | null;
  performedAt: string;
  type: string;
  flightHoursAtService: string | null;
  nextMaintenanceHours: string | null;
  cost: string | null;
  description: string;
  createdAt: string;
}

export interface FleetAlertItem {
  id: string;
  kind: "MAINTENANCE" | "EXPIRY" | "BATTERY";
  severity: "WARNING" | "CRITICAL";
  title: string;
  detail: string;
}

export function evaluateDroneMaintenanceAlert(params: {
  totalFlightHours: Decimal.Value;
  nextMaintenanceHours: Decimal.Value;
  warnBeforeHours: Decimal.Value;
}): { remainingHours: string; alert: "OK" | "DUE_SOON" | "OVERDUE" } {
  const total = new Decimal(params.totalFlightHours);
  const next = new Decimal(params.nextMaintenanceHours);
  const warn = new Decimal(params.warnBeforeHours);
  const remaining = next.minus(total);

  if (remaining.lessThanOrEqualTo(0)) {
    return {
      remainingHours: remaining.toFixed(2, Decimal.ROUND_HALF_UP),
      alert: "OVERDUE",
    };
  }
  if (remaining.lessThanOrEqualTo(warn)) {
    return {
      remainingHours: remaining.toFixed(2, Decimal.ROUND_HALF_UP),
      alert: "DUE_SOON",
    };
  }
  return {
    remainingHours: remaining.toFixed(2, Decimal.ROUND_HALF_UP),
    alert: "OK",
  };
}

export async function listFleetOverview(): Promise<{
  drones: DroneDTO[];
  batteries: BatteryDTO[];
  maintenanceLogs: MaintenanceLogDTO[];
  alerts: FleetAlertItem[];
}> {
  const [droneRows, batteryRows, logRows] = await Promise.all([
    db.drone.findMany({
      where: { deletedAt: null },
      orderBy: [{ status: "asc" }, { name: "asc" }],
      take: 100,
      include: { _count: { select: { batteries: { where: { deletedAt: null } } } } },
    }),
    db.battery.findMany({
      where: { deletedAt: null },
      orderBy: [{ status: "asc" }, { code: "asc" }],
      take: 150,
      include: { drone: { select: { name: true } } },
    }),
    db.maintenanceLog.findMany({
      orderBy: [{ performedAt: "desc" }, { createdAt: "desc" }],
      take: 50,
      include: {
        drone: { select: { name: true } },
        battery: { select: { code: true } },
      },
    }),
  ]);

  const todayStr = getIstanbulTodayString();
  const alerts: FleetAlertItem[] = [];

  const drones: DroneDTO[] = droneRows.map((d) => {
    const evalRes = evaluateDroneMaintenanceAlert({
      totalFlightHours: d.totalFlightHours.toString(),
      nextMaintenanceHours: d.nextMaintenanceHours.toString(),
      warnBeforeHours: d.maintenanceWarnBeforeHours.toString(),
    });
    const pilotExp = d.pilotLicenseExpiry ? toDateOnlyString(d.pilotLicenseExpiry) : null;
    const insExp = d.insuranceExpiry ? toDateOnlyString(d.insuranceExpiry) : null;

    if (d.status !== "RETIRED" && evalRes.alert !== "OK") {
      alerts.push({
        id: `maint-${d.id}`,
        kind: "MAINTENANCE",
        severity: evalRes.alert === "OVERDUE" ? "CRITICAL" : "WARNING",
        title: `${d.name} (${d.serialNo}) bakım zamanı`,
        detail:
          evalRes.alert === "OVERDUE"
            ? `Bakım eşiği aşıldı (${d.totalFlightHours.toFixed(1)} / ${d.nextMaintenanceHours.toFixed(1)} sa).`
            : `Bakıma ${evalRes.remainingHours} saat kaldı.`,
      });
    }

    for (const [label, expDate] of [
      ["Pilot belgesi", pilotExp],
      ["Sigorta/ruhsat", insExp],
    ] as const) {
      if (d.status !== "RETIRED" && expDate) {
        const diff = diffDaysDateOnly(todayStr, expDate);
        if (diff <= 30) {
          alerts.push({
            id: `exp-${d.id}-${label}`,
            kind: "EXPIRY",
            severity: diff <= 7 ? "CRITICAL" : "WARNING",
            title: `${d.name} — ${label} süresi`,
            detail:
              diff < 0
                ? `Süresi ${Math.abs(diff)} gün önce doldu.`
                : diff === 0
                  ? "Süresi bugün doluyor."
                  : `Süresinin dolmasına ${diff} gün kaldı.`,
          });
        }
      }
    }

    return {
      id: d.id,
      name: d.name,
      model: d.model,
      serialNo: d.serialNo,
      totalFlightHours: d.totalFlightHours.toFixed(2),
      lastMaintenanceAt: d.lastMaintenanceAt ? toDateOnlyString(d.lastMaintenanceAt) : null,
      nextMaintenanceHours: d.nextMaintenanceHours.toFixed(2),
      maintenanceWarnBeforeHours: d.maintenanceWarnBeforeHours.toFixed(2),
      hoursUntilMaintenance: evalRes.remainingHours,
      maintenanceAlert: evalRes.alert,
      status: d.status,
      pilotLicenseExpiry: pilotExp,
      insuranceExpiry: insExp,
      notes: d.notes ?? "",
      batteryCount: d._count.batteries,
    };
  });

  const batteries: BatteryDTO[] = batteryRows.map((b) => {
    const needsAttention =
      b.status !== "RETIRED" &&
      (b.healthPercent <= 70 || b.cycleCount >= Math.floor(b.maxCycles * 0.9));
    if (needsAttention) {
      alerts.push({
        id: `bat-${b.id}`,
        kind: "BATTERY",
        severity: b.healthPercent <= 50 || b.cycleCount >= b.maxCycles ? "CRITICAL" : "WARNING",
        title: `Batarya ${b.code} kontrol gerektiriyor`,
        detail: `Sağlık %${b.healthPercent} · Döngü ${b.cycleCount}/${b.maxCycles}`,
      });
    }
    return {
      id: b.id,
      code: b.code,
      droneId: b.droneId,
      droneName: b.drone?.name ?? null,
      cycleCount: b.cycleCount,
      maxCycles: b.maxCycles,
      healthPercent: b.healthPercent,
      status: b.status,
      lastCheckedAt: b.lastCheckedAt ? toDateOnlyString(b.lastCheckedAt) : null,
      notes: b.notes ?? "",
      needsAttention,
    };
  });

  const maintenanceLogs: MaintenanceLogDTO[] = logRows.map((m) => ({
    id: m.id,
    droneId: m.droneId,
    droneName: m.drone?.name ?? null,
    batteryId: m.batteryId,
    batteryCode: m.battery?.code ?? null,
    performedAt: toDateOnlyString(m.performedAt),
    type: m.type,
    flightHoursAtService: m.flightHoursAtService ? m.flightHoursAtService.toFixed(2) : null,
    nextMaintenanceHours: m.nextMaintenanceHours ? m.nextMaintenanceHours.toFixed(2) : null,
    cost: m.cost ? m.cost.toFixed(2) : null,
    description: m.description,
    createdAt: m.createdAt.toISOString(),
  }));

  return { drones, batteries, maintenanceLogs, alerts };
}

export async function listActiveDroneOptions(): Promise<
  Array<{ id: string; name: string; model: string; serialNo: string }>
> {
  return db.drone.findMany({
    where: { deletedAt: null, status: "ACTIVE" },
    orderBy: { name: "asc" },
    take: 50,
    select: { id: true, name: true, model: true, serialNo: true },
  });
}

export async function createDroneRecord(input: CreateDroneInput) {
  try {
    return await db.drone.create({
      data: {
        name: input.name,
        model: input.model,
        serialNo: input.serialNo,
        totalFlightHours: new Prisma.Decimal(input.totalFlightHours),
        lastMaintenanceAt: input.lastMaintenanceAt
          ? parseDateOnly(input.lastMaintenanceAt)
          : null,
        nextMaintenanceHours: new Prisma.Decimal(input.nextMaintenanceHours),
        maintenanceWarnBeforeHours: new Prisma.Decimal(
          input.maintenanceWarnBeforeHours,
        ),
        status: input.status,
        pilotLicenseExpiry: input.pilotLicenseExpiry
          ? parseDateOnly(input.pilotLicenseExpiry)
          : null,
        insuranceExpiry: input.insuranceExpiry
          ? parseDateOnly(input.insuranceExpiry)
          : null,
        notes: input.notes || null,
      },
      select: { id: true, serialNo: true, name: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("CONFLICT", "Bu seri numarasına sahip bir dron zaten kayıtlı.");
    }
    throw err;
  }
}

export async function updateDroneRecord(input: UpdateDroneInput) {
  const existing = await db.drone.findFirst({
    where: { id: input.id, deletedAt: null },
    select: { id: true, serialNo: true, status: true },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Dron kaydı bulunamadı.");

  try {
    return await db.drone.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        model: input.model,
        serialNo: input.serialNo,
        totalFlightHours: new Prisma.Decimal(input.totalFlightHours),
        lastMaintenanceAt: input.lastMaintenanceAt
          ? parseDateOnly(input.lastMaintenanceAt)
          : null,
        nextMaintenanceHours: new Prisma.Decimal(input.nextMaintenanceHours),
        maintenanceWarnBeforeHours: new Prisma.Decimal(
          input.maintenanceWarnBeforeHours,
        ),
        status: input.status,
        pilotLicenseExpiry: input.pilotLicenseExpiry
          ? parseDateOnly(input.pilotLicenseExpiry)
          : null,
        insuranceExpiry: input.insuranceExpiry
          ? parseDateOnly(input.insuranceExpiry)
          : null,
        notes: input.notes || null,
      },
      select: { id: true, serialNo: true, name: true, status: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("CONFLICT", "Bu seri numarası başka bir drona ait.");
    }
    throw err;
  }
}

export async function createBatteryRecord(input: CreateBatteryInput) {
  try {
    return await db.battery.create({
      data: {
        code: input.code,
        droneId: input.droneId,
        cycleCount: input.cycleCount,
        maxCycles: input.maxCycles,
        healthPercent: input.healthPercent,
        status: input.status,
        lastCheckedAt: input.lastCheckedAt ? parseDateOnly(input.lastCheckedAt) : null,
        notes: input.notes || null,
      },
      select: { id: true, code: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("CONFLICT", "Bu batarya kodu zaten kayıtlı.");
    }
    throw err;
  }
}

export async function updateBatteryRecord(input: UpdateBatteryInput) {
  const existing = await db.battery.findFirst({
    where: { id: input.id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Batarya kaydı bulunamadı.");

  try {
    return await db.battery.update({
      where: { id: existing.id },
      data: {
        code: input.code,
        droneId: input.droneId,
        cycleCount: input.cycleCount,
        maxCycles: input.maxCycles,
        healthPercent: input.healthPercent,
        status: input.status,
        lastCheckedAt: input.lastCheckedAt ? parseDateOnly(input.lastCheckedAt) : null,
        notes: input.notes || null,
      },
      select: { id: true, code: true },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError("CONFLICT", "Bu batarya kodu başka bir kayda ait.");
    }
    throw err;
  }
}

export async function createMaintenanceLogRecord(
  input: CreateMaintenanceLogInput,
  createdById: string,
) {
  return db.$transaction(async (tx) => {
    let flightHoursAtService: Prisma.Decimal | null = null;
    if (input.droneId) {
      const drone = await tx.drone.findFirst({
        where: { id: input.droneId, deletedAt: null },
        select: { id: true, totalFlightHours: true },
      });
      if (!drone) throw new AppError("NOT_FOUND", "Seçilen dron bulunamadı.");
      flightHoursAtService = drone.totalFlightHours;

      await tx.drone.update({
        where: { id: drone.id },
        data: {
          lastMaintenanceAt: parseDateOnly(input.performedAt),
          ...(input.nextMaintenanceHours
            ? { nextMaintenanceHours: new Prisma.Decimal(input.nextMaintenanceHours) }
            : {}),
          ...(input.setDroneActive ? { status: "ACTIVE" } : {}),
        },
      });
    }

    if (input.batteryId) {
      const bat = await tx.battery.findFirst({
        where: { id: input.batteryId, deletedAt: null },
        select: { id: true },
      });
      if (!bat) throw new AppError("NOT_FOUND", "Seçilen batarya bulunamadı.");
      await tx.battery.update({
        where: { id: bat.id },
        data: { lastCheckedAt: parseDateOnly(input.performedAt) },
      });
    }

    return tx.maintenanceLog.create({
      data: {
        droneId: input.droneId,
        batteryId: input.batteryId,
        performedAt: parseDateOnly(input.performedAt),
        type: input.type,
        flightHoursAtService,
        nextMaintenanceHours: input.nextMaintenanceHours
          ? new Prisma.Decimal(input.nextMaintenanceHours)
          : null,
        cost: input.cost ? new Prisma.Decimal(input.cost) : null,
        description: input.description,
        createdById,
      },
      select: { id: true, droneId: true, batteryId: true, type: true },
    });
  });
}

export async function applyOperationDroneHoursInTx(
  tx: Prisma.TransactionClient,
  params: { droneId: string; durationHours: Prisma.Decimal | string },
): Promise<void> {
  const drone = await tx.drone.findFirst({
    where: { id: params.droneId, deletedAt: null },
    select: { id: true, totalFlightHours: true },
  });
  if (!drone) return;

  const nextTotal = new Decimal(drone.totalFlightHours.toString()).plus(
    new Decimal(params.durationHours.toString()),
  );
  await tx.drone.update({
    where: { id: drone.id },
    data: {
      totalFlightHours: new Prisma.Decimal(
        nextTotal.toFixed(2, Decimal.ROUND_HALF_UP),
      ),
    },
  });
}

export async function reverseOperationDroneHoursInTx(
  tx: Prisma.TransactionClient,
  params: { droneId: string; durationHours: Prisma.Decimal | string },
): Promise<void> {
  const drone = await tx.drone.findFirst({
    where: { id: params.droneId, deletedAt: null },
    select: { id: true, totalFlightHours: true },
  });
  if (!drone) return;

  const reduced = new Decimal(drone.totalFlightHours.toString()).minus(
    new Decimal(params.durationHours.toString()),
  );
  const clamped = reduced.isNegative() ? new Decimal(0) : reduced;
  await tx.drone.update({
    where: { id: drone.id },
    data: {
      totalFlightHours: new Prisma.Decimal(
        clamped.toFixed(2, Decimal.ROUND_HALF_UP),
      ),
    },
  });
}
