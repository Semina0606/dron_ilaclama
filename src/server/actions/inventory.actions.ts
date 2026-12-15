"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import {
  archiveEntitySchema,
  createBatterySchema,
  createChemicalStockSchema,
  createDroneSchema,
  createMaintenanceLogSchema,
  createStockMovementSchema,
  updateBatterySchema,
  updateChemicalStockSchema,
  updateDroneSchema,
} from "@/lib/validators/inventory";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  createBatteryRecord,
  createDroneRecord,
  createMaintenanceLogRecord,
  updateBatteryRecord,
  updateDroneRecord,
} from "@/server/services/fleet.service";
import {
  createChemicalStockRecord,
  createStockMovementRecord,
  updateChemicalStockRecord,
} from "@/server/services/stock.service";

function revalidateInventory() {
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/operations");
}

const createDroneHandler = safeAction({
  schema: createDroneSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const created = await createDroneRecord(input);
    setAudit({
      action: "DRONE_CREATED",
      entity: "Drone",
      entityId: created.id,
      newData: { name: created.name, serialNo: created.serialNo },
    });
    revalidateInventory();
    return created;
  },
});

export async function createDroneAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; serialNo: string; name: string }>> {
  return createDroneHandler(rawInput);
}

const updateDroneHandler = safeAction({
  schema: updateDroneSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const updated = await updateDroneRecord(input);
    setAudit({
      action: "DRONE_UPDATED",
      entity: "Drone",
      entityId: updated.id,
      newData: { name: updated.name, serialNo: updated.serialNo, status: updated.status },
    });
    revalidateInventory();
    return updated;
  },
});

export async function updateDroneAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; serialNo: string; name: string; status: string }>> {
  return updateDroneHandler(rawInput);
}

const archiveDroneHandler = safeAction({
  schema: archiveEntitySchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const existing = await db.drone.findFirst({
      where: { id: input.id, deletedAt: null },
      select: { id: true, name: true },
    });
    if (!existing) throw new AppError("NOT_FOUND", "Dron kaydı bulunamadı.");
    await db.drone.update({
      where: { id: existing.id },
      data: { deletedAt: new Date(), status: "RETIRED" },
    });
    setAudit({
      action: "DRONE_ARCHIVED",
      entity: "Drone",
      entityId: existing.id,
      oldData: { name: existing.name },
    });
    revalidateInventory();
    return { id: existing.id };
  },
});

export async function archiveDroneAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return archiveDroneHandler(rawInput);
}

const createBatteryHandler = safeAction({
  schema: createBatterySchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const created = await createBatteryRecord(input);
    setAudit({
      action: "BATTERY_CREATED",
      entity: "Battery",
      entityId: created.id,
      newData: { code: created.code },
    });
    revalidateInventory();
    return created;
  },
});

export async function createBatteryAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; code: string }>> {
  return createBatteryHandler(rawInput);
}

const updateBatteryHandler = safeAction({
  schema: updateBatterySchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const updated = await updateBatteryRecord(input);
    setAudit({
      action: "BATTERY_UPDATED",
      entity: "Battery",
      entityId: updated.id,
      newData: { code: updated.code, cycleCount: input.cycleCount, healthPercent: input.healthPercent },
    });
    revalidateInventory();
    return updated;
  },
});

export async function updateBatteryAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; code: string }>> {
  return updateBatteryHandler(rawInput);
}

const createMaintenanceLogHandler = safeAction({
  schema: createMaintenanceLogSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const created = await createMaintenanceLogRecord(input, user.id);
    setAudit({
      action: "MAINTENANCE_LOG_CREATED",
      entity: "MaintenanceLog",
      entityId: created.id,
      newData: {
        droneId: created.droneId,
        batteryId: created.batteryId,
        type: created.type,
      },
    });
    revalidateInventory();
    return created;
  },
});

export async function createMaintenanceLogAction(
  rawInput: unknown,
): Promise<
  ActionResult<{ id: string; droneId: string | null; batteryId: string | null; type: string }>
> {
  return createMaintenanceLogHandler(rawInput);
}

const createChemicalStockHandler = safeAction({
  schema: createChemicalStockSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const created = await createChemicalStockRecord(input, user.id);
    setAudit({
      action: "CHEMICAL_STOCK_CREATED",
      entity: "ChemicalStock",
      entityId: created.id,
      newData: { name: created.name, unit: input.unit, initialQuantity: input.initialQuantity },
    });
    revalidateInventory();
    return created;
  },
});

export async function createChemicalStockAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  return createChemicalStockHandler(rawInput);
}

const updateChemicalStockHandler = safeAction({
  schema: updateChemicalStockSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const updated = await updateChemicalStockRecord(input);
    setAudit({
      action: "CHEMICAL_STOCK_UPDATED",
      entity: "ChemicalStock",
      entityId: updated.id,
      newData: {
        name: updated.name,
        criticalThreshold: input.criticalThreshold,
        unitCost: input.unitCost,
      },
    });
    revalidateInventory();
    return updated;
  },
});

export async function updateChemicalStockAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; name: string }>> {
  return updateChemicalStockHandler(rawInput);
}

const createStockMovementHandler = safeAction({
  schema: createStockMovementSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    if (input.type === "ADJUST" && user.role !== "ADMIN") {
      throw new AppError("FORBIDDEN", "Stok düzeltme işlemini yalnızca yönetici yapabilir.");
    }
    const res = await createStockMovementRecord(input, user.id);
    setAudit({
      action: "STOCK_MOVEMENT_RECORDED",
      entity: "StockMovement",
      entityId: res.movementId,
      newData: {
        chemicalStockId: input.chemicalStockId,
        type: input.type,
        quantity: input.quantity,
        balanceAfter: res.balanceAfter,
        reason: input.reason,
      },
    });
    revalidateInventory();
    return res;
  },
});

export async function createStockMovementAction(
  rawInput: unknown,
): Promise<
  ActionResult<{ movementId: string; balanceAfter: string; chemicalName: string }>
> {
  return createStockMovementHandler(rawInput);
}
