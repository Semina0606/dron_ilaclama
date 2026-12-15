import Decimal from "decimal.js";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type {
  CreateChemicalStockInput,
  CreateStockMovementInput,
  UpdateChemicalStockInput,
} from "@/lib/validators/inventory";
import { AppError } from "@/server/action";

export interface ChemicalStockDTO {
  id: string;
  name: string;
  unit: "LITER" | "KILOGRAM";
  unitLabel: string;
  currentQuantity: string;
  criticalThreshold: string;
  unitCost: string;
  isLowStock: boolean;
  notes: string;
}

export interface StockMovementDTO {
  id: string;
  chemicalStockId: string;
  chemicalName: string;
  unitLabel: string;
  type: "IN" | "OUT" | "ADJUST";
  quantity: string;
  balanceAfter: string;
  operationId: string | null;
  reversesMovementId: string | null;
  reason: string;
  createdAt: string;
}

export function getChemicalUnitLabel(unit: "LITER" | "KILOGRAM"): string {
  return unit === "LITER" ? "L" : "Kg";
}

export function computeNextStockBalance(params: {
  currentBalance: Decimal.Value;
  type: "IN" | "OUT" | "ADJUST";
  quantity: Decimal.Value;
}): Decimal {
  const current = new Decimal(params.currentBalance);
  const qty = new Decimal(params.quantity);

  if (params.type === "IN") {
    if (qty.lessThanOrEqualTo(0)) {
      throw new AppError("VALIDATION", "Stok giriş miktarı sıfırdan büyük olmalıdır.");
    }
    return current.plus(qty);
  }

  if (params.type === "OUT") {
    if (qty.lessThanOrEqualTo(0)) {
      throw new AppError("VALIDATION", "Stok çıkış miktarı sıfırdan büyük olmalıdır.");
    }
    const next = current.minus(qty);
    if (next.lessThan(0)) {
      throw new AppError(
        "VALIDATION",
        `Yetersiz stok: mevcut miktar (${current.toFixed(3)}) eksiye düşemez.`,
      );
    }
    return next;
  }

  // ADJUST (signed delta)
  if (qty.isZero()) {
    throw new AppError("VALIDATION", "Stok düzeltme miktarı sıfır olamaz.");
  }
  const next = current.plus(qty);
  if (next.lessThan(0)) {
    throw new AppError(
      "VALIDATION",
      `Stok düzeltmesi sonucu miktar (${next.toFixed(3)}) eksiye düşemez.`,
    );
  }
  return next;
}

export async function recordStockMovementInTx(
  tx: Prisma.TransactionClient,
  params: {
    chemicalStockId: string;
    type: "IN" | "OUT" | "ADJUST";
    quantity: Decimal.Value;
    operationId?: string | null;
    reversesMovementId?: string | null;
    reason: string;
    createdById?: string | null;
  },
): Promise<{ movementId: string; balanceAfter: string; chemicalName: string }> {
  const stock = await tx.chemicalStock.findFirst({
    where: { id: params.chemicalStockId, deletedAt: null },
    select: { id: true, name: true, currentQuantity: true },
  });
  if (!stock) {
    throw new AppError("NOT_FOUND", "İlaç stok kaydı bulunamadı.");
  }

  const nextBalance = computeNextStockBalance({
    currentBalance: stock.currentQuantity.toString(),
    type: params.type,
    quantity: params.quantity,
  });

  const qtyFormatted = new Decimal(params.quantity).toFixed(3, Decimal.ROUND_HALF_UP);
  const balFormatted = nextBalance.toFixed(3, Decimal.ROUND_HALF_UP);

  await tx.chemicalStock.update({
    where: { id: stock.id },
    data: { currentQuantity: new Prisma.Decimal(balFormatted) },
  });

  const movement = await tx.stockMovement.create({
    data: {
      chemicalStockId: stock.id,
      type: params.type,
      quantity: new Prisma.Decimal(qtyFormatted),
      balanceAfter: new Prisma.Decimal(balFormatted),
      operationId: params.operationId ?? null,
      reversesMovementId: params.reversesMovementId ?? null,
      reason: params.reason,
      createdById: params.createdById ?? null,
    },
    select: { id: true },
  });

  return {
    movementId: movement.id,
    balanceAfter: balFormatted,
    chemicalName: stock.name,
  };
}

export async function reverseOperationStockMovementsInTx(
  tx: Prisma.TransactionClient,
  params: {
    operationId: string;
    reason: string;
    createdById?: string | null;
  },
): Promise<number> {
  const outgoing = await tx.stockMovement.findMany({
    where: {
      operationId: params.operationId,
      type: "OUT",
      reversedBy: null,
    },
    select: {
      id: true,
      chemicalStockId: true,
      quantity: true,
    },
  });

  let reversedCount = 0;
  for (const mov of outgoing) {
    await recordStockMovementInTx(tx, {
      chemicalStockId: mov.chemicalStockId,
      type: "IN",
      quantity: mov.quantity.toString(),
      operationId: params.operationId,
      reversesMovementId: mov.id,
      reason: `Operasyon iptali ters hareketi: ${params.reason}`.slice(0, 300),
      createdById: params.createdById ?? null,
    });
    reversedCount += 1;
  }

  return reversedCount;
}

export async function listStockOverview(): Promise<{
  stocks: ChemicalStockDTO[];
  movements: StockMovementDTO[];
  lowStockItems: ChemicalStockDTO[];
}> {
  const [stockRows, movementRows] = await Promise.all([
    db.chemicalStock.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      take: 150,
    }),
    db.stockMovement.findMany({
      orderBy: { createdAt: "desc" },
      take: 80,
      include: {
        chemicalStock: { select: { name: true, unit: true } },
      },
    }),
  ]);

  const stocks: ChemicalStockDTO[] = stockRows.map((s) => {
    const curr = new Decimal(s.currentQuantity.toString());
    const crit = new Decimal(s.criticalThreshold.toString());
    const isLowStock = crit.greaterThan(0) && curr.lessThanOrEqualTo(crit);

    return {
      id: s.id,
      name: s.name,
      unit: s.unit,
      unitLabel: getChemicalUnitLabel(s.unit),
      currentQuantity: curr.toFixed(3, Decimal.ROUND_HALF_UP),
      criticalThreshold: crit.toFixed(3, Decimal.ROUND_HALF_UP),
      unitCost: s.unitCost.toFixed(2),
      isLowStock,
      notes: s.notes ?? "",
    };
  });

  const movements: StockMovementDTO[] = movementRows.map((m) => ({
    id: m.id,
    chemicalStockId: m.chemicalStockId,
    chemicalName: m.chemicalStock.name,
    unitLabel: getChemicalUnitLabel(m.chemicalStock.unit),
    type: m.type,
    quantity: m.quantity.toFixed(3),
    balanceAfter: m.balanceAfter.toFixed(3),
    operationId: m.operationId,
    reversesMovementId: m.reversesMovementId,
    reason: m.reason,
    createdAt: m.createdAt.toISOString(),
  }));

  return {
    stocks,
    movements,
    lowStockItems: stocks.filter((s) => s.isLowStock),
  };
}

export async function listActiveChemicalStockOptions(): Promise<
  Array<{ id: string; name: string; unitLabel: string; currentQuantity: string }>
> {
  const rows = await db.chemicalStock.findMany({
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    take: 100,
    select: { id: true, name: true, unit: true, currentQuantity: true },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    unitLabel: getChemicalUnitLabel(r.unit),
    currentQuantity: r.currentQuantity.toFixed(3),
  }));
}

export async function createChemicalStockRecord(
  input: CreateChemicalStockInput,
  createdById: string,
) {
  return db.$transaction(async (tx) => {
    const initialQty = new Decimal(input.initialQuantity);
    const created = await tx.chemicalStock.create({
      data: {
        name: input.name,
        unit: input.unit,
        currentQuantity: new Prisma.Decimal("0.000"),
        criticalThreshold: new Prisma.Decimal(input.criticalThreshold),
        unitCost: new Prisma.Decimal(input.unitCost),
        notes: input.notes || null,
      },
      select: { id: true, name: true },
    });

    if (initialQty.greaterThan(0)) {
      await recordStockMovementInTx(tx, {
        chemicalStockId: created.id,
        type: "IN",
        quantity: initialQty.toFixed(3, Decimal.ROUND_HALF_UP),
        reason: "Başlangıç stok girişi",
        createdById,
      });
    }

    return created;
  });
}

export async function updateChemicalStockRecord(input: UpdateChemicalStockInput) {
  const existing = await db.chemicalStock.findFirst({
    where: { id: input.id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) throw new AppError("NOT_FOUND", "İlaç stok kaydı bulunamadı.");

  return db.chemicalStock.update({
    where: { id: existing.id },
    data: {
      name: input.name,
      unit: input.unit,
      criticalThreshold: new Prisma.Decimal(input.criticalThreshold),
      unitCost: new Prisma.Decimal(input.unitCost),
      notes: input.notes || null,
    },
    select: { id: true, name: true },
  });
}

export async function createStockMovementRecord(
  input: CreateStockMovementInput,
  createdById: string,
) {
  return db.$transaction((tx) =>
    recordStockMovementInTx(tx, {
      chemicalStockId: input.chemicalStockId,
      type: input.type,
      quantity: input.quantity,
      reason: input.reason,
      createdById,
    }),
  );
}
