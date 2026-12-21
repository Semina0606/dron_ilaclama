import Decimal from "decimal.js";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parseDateOnly, toDateOnlyString } from "@/lib/date";
import {
  planAutoAllocations,
  toMoney,
  validateManualAllocations,
  type OpenReceivableCandidate,
  type PlannedAllocation,
} from "@/lib/finance-math";
import type {
  AddExpenseInput,
  AddIncomeInput,
  RecordCustomerPaymentInput,
} from "@/lib/validators/finance";
import { AppError } from "@/server/action";
import { assertMonthNotLocked } from "@/server/services/period-lock.service";

export type FinanceTxClient = Prisma.TransactionClient;

export async function createReceivableForOperationInTx(
  tx: FinanceTxClient,
  params: {
    operationId: string;
    customerId: string;
    totalAmount: Prisma.Decimal;
    dueType: "FIXED" | "AT_HARVEST" | "ON_DELIVERY";
    paymentDueDate: Date | null;
    operationDate: Date;
  },
): Promise<{ id: string; created: boolean } | null> {
  const total = toMoney(params.totalAmount.toString());
  if (total.lte(0)) {
    return null;
  }

  const existing = await tx.receivable.findUnique({
    where: { operationId: params.operationId },
    select: { id: true, deletedAt: true },
  });

  if (existing && existing.deletedAt === null) {
    return { id: existing.id, created: false };
  }

  const dueDate =
    params.dueType === "AT_HARVEST"
      ? null
      : params.dueType === "FIXED"
        ? (params.paymentDueDate ?? params.operationDate)
        : params.operationDate;

  if (existing && existing.deletedAt !== null) {
    const restored = await tx.receivable.update({
      where: { id: existing.id },
      data: {
        totalAmount: new Prisma.Decimal(total.toFixed(2)),
        dueType: params.dueType,
        dueDate,
        deletedAt: null,
      },
      select: { id: true },
    });
    return { id: restored.id, created: true };
  }

  const created = await tx.receivable.create({
    data: {
      operationId: params.operationId,
      customerId: params.customerId,
      totalAmount: new Prisma.Decimal(total.toFixed(2)),
      dueType: params.dueType,
      dueDate,
    },
    select: { id: true },
  });

  return { id: created.id, created: true };
}

export async function cancelReceivableForOperationInTx(
  tx: FinanceTxClient,
  operationId: string,
): Promise<{ receivableId: string } | null> {
  const rec = await tx.receivable.findUnique({
    where: { operationId },
    select: { id: true, deletedAt: true },
  });

  if (!rec || rec.deletedAt !== null) {
    return null;
  }

  const activeAllocations = await tx.allocation.count({
    where: { receivableId: rec.id, reversedAt: null },
  });

  if (activeAllocations > 0) {
    throw new AppError(
      "CONFLICT",
      "Bu operasyona bağlı alacağa tahsilat dağıtılmış. İptal için önce ilgili tahsilat kaydına ters kayıt yapılmalıdır.",
    );
  }

  await tx.receivable.update({
    where: { id: rec.id },
    data: { deletedAt: new Date() },
  });

  return { receivableId: rec.id };
}

async function loadOpenReceivablesInTx(
  tx: FinanceTxClient,
  customerId: string,
): Promise<OpenReceivableCandidate[]> {
  const receivables = await tx.receivable.findMany({
    where: { customerId, deletedAt: null },
    select: {
      id: true,
      totalAmount: true,
      dueDate: true,
      createdAt: true,
    },
  });

  if (receivables.length === 0) return [];

  const grouped = await tx.allocation.groupBy({
    by: ["receivableId"],
    where: {
      receivableId: { in: receivables.map((r) => r.id) },
      reversedAt: null,
    },
    _sum: { amount: true },
  });

  const paidById = new Map<string, Decimal>();
  for (const row of grouped) {
    paidById.set(row.receivableId, toMoney(row._sum.amount?.toString() ?? "0"));
  }

  const open: OpenReceivableCandidate[] = [];
  for (const rec of receivables) {
    const total = toMoney(rec.totalAmount.toString());
    const paid = paidById.get(rec.id) ?? toMoney("0");
    const remaining = total.minus(paid).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    if (remaining.gt(0)) {
      open.push({
        id: rec.id,
        remainingAmount: remaining.toFixed(2),
        dueDate: rec.dueDate ? toDateOnlyString(rec.dueDate) : null,
        createdAt: rec.createdAt,
      });
    }
  }
  return open;
}

export async function addIncome(
  input: AddIncomeInput,
  actorId: string,
): Promise<{ id: string; amount: string }> {
  await assertMonthNotLocked(input.date);

  if (input.customerId) {
    const customer = await db.customer.findFirst({
      where: { id: input.customerId, deletedAt: null },
      select: { id: true },
    });
    if (!customer) {
      throw new AppError("NOT_FOUND", "Seçilen müşteri kaydı bulunamadı.");
    }
  }

  const amount = toMoney(input.amount);
  const created = await db.transaction.create({
    data: {
      type: "INCOME",
      status: "POSTED",
      category: input.category,
      amount: new Prisma.Decimal(amount.toFixed(2)),
      date: parseDateOnly(input.date),
      method: input.method,
      customerId: input.customerId ?? null,
      description: input.description,
      checkNo: input.method === "CHECK" ? input.checkNo?.trim() || null : null,
      checkDueDate:
        input.method === "CHECK" && input.checkDueDate
          ? parseDateOnly(input.checkDueDate)
          : null,
      checkStatus: input.method === "CHECK" ? "PENDING" : null,
      createdById: actorId,
    },
    select: { id: true },
  });

  return { id: created.id, amount: amount.toFixed(2) };
}

export async function addExpense(
  input: AddExpenseInput,
  actorId: string,
): Promise<{ id: string; amount: string }> {
  await assertMonthNotLocked(input.date);

  const amount = toMoney(input.amount);
  const created = await db.transaction.create({
    data: {
      type: "EXPENSE",
      status: "POSTED",
      category: input.category,
      amount: new Prisma.Decimal(amount.toFixed(2)),
      date: parseDateOnly(input.date),
      method: input.method,
      description: input.description,
      checkNo: input.method === "CHECK" ? input.checkNo?.trim() || null : null,
      checkDueDate:
        input.method === "CHECK" && input.checkDueDate
          ? parseDateOnly(input.checkDueDate)
          : null,
      checkStatus: input.method === "CHECK" ? "PENDING" : null,
      createdById: actorId,
    },
    select: { id: true },
  });

  return { id: created.id, amount: amount.toFixed(2) };
}

export interface RecordPaymentResult {
  transactionId: string;
  amount: string;
  allocatedTotal: string;
  advanceAmount: string;
  allocations: PlannedAllocation[];
}

export async function recordCustomerPayment(
  input: RecordCustomerPaymentInput,
  actorId: string,
): Promise<RecordPaymentResult> {
  return db.$transaction(async (tx) => {
    await assertMonthNotLocked(input.date, tx);

    const customer = await tx.customer.findFirst({
      where: { id: input.customerId, deletedAt: null },
      select: { id: true },
    });
    if (!customer) {
      throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
    }

    const openReceivables = await loadOpenReceivablesInTx(tx, input.customerId);
    const paymentAmount = toMoney(input.amount);

    let plan: {
      allocations: PlannedAllocation[];
      allocatedTotal: string;
      advanceAmount: string;
    };

    try {
      if (input.autoAllocate) {
        plan = planAutoAllocations(paymentAmount, openReceivables);
      } else {
        const remainingMap = new Map<string, string>(
          openReceivables.map((r) => [r.id, String(r.remainingAmount)]),
        );
        plan = validateManualAllocations(
          paymentAmount,
          input.allocations ?? [],
          remainingMap,
        );
      }
    } catch (err) {
      throw new AppError(
        "VALIDATION",
        err instanceof Error ? err.message : "Tahsilat dağıtımı geçersiz.",
      );
    }

    const createdTx = await tx.transaction.create({
      data: {
        type: "INCOME",
        status: "POSTED",
        category:
          plan.allocations.length === 0 ? "Avans/Kapora" : input.category,
        amount: new Prisma.Decimal(paymentAmount.toFixed(2)),
        date: parseDateOnly(input.date),
        method: input.method,
        customerId: input.customerId,
        description: input.description,
        checkNo:
          input.method === "CHECK" ? input.checkNo?.trim() || null : null,
        checkDueDate:
          input.method === "CHECK" && input.checkDueDate
            ? parseDateOnly(input.checkDueDate)
            : null,
        checkStatus: input.method === "CHECK" ? "PENDING" : null,
        createdById: actorId,
      },
      select: { id: true },
    });

    if (plan.allocations.length > 0) {
      await tx.allocation.createMany({
        data: plan.allocations.map((a) => ({
          transactionId: createdTx.id,
          receivableId: a.receivableId,
          amount: new Prisma.Decimal(a.amount),
        })),
      });
    }

    return {
      transactionId: createdTx.id,
      amount: paymentAmount.toFixed(2),
      allocatedTotal: plan.allocatedTotal,
      advanceAmount: plan.advanceAmount,
      allocations: plan.allocations,
    };
  });
}

export interface AdvanceSuggestion {
  availableAdvance: string;
  applicableAmount: string;
  remainingAdvanceAfter: string;
  allocations: PlannedAllocation[];
}

export async function suggestAdvanceAllocation(
  customerId: string,
): Promise<AdvanceSuggestion> {
  return db.$transaction(async (tx) => {
    const incomeTxs = await tx.transaction.findMany({
      where: {
        customerId,
        type: "INCOME",
        status: "POSTED",
        deletedAt: null,
        reversesId: null,
        reversedBy: { is: null },
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        amount: true,
        allocations: {
          where: { reversedAt: null },
          select: { amount: true },
        },
      },
    });

    let totalAdvance = toMoney("0");
    for (const item of incomeTxs) {
      const allocated = item.allocations.reduce(
        (acc, a) => acc.plus(toMoney(a.amount.toString())),
        toMoney("0"),
      );
      const unallocated = toMoney(item.amount.toString()).minus(allocated);
      if (unallocated.gt(0)) {
        totalAdvance = totalAdvance.plus(unallocated);
      }
    }

    if (totalAdvance.lte(0)) {
      return {
        availableAdvance: "0.00",
        applicableAmount: "0.00",
        remainingAdvanceAfter: "0.00",
        allocations: [],
      };
    }

    const openReceivables = await loadOpenReceivablesInTx(tx, customerId);
    const plan = planAutoAllocations(totalAdvance, openReceivables);

    return {
      availableAdvance: totalAdvance.toFixed(2),
      applicableAmount: plan.allocatedTotal,
      remainingAdvanceAfter: plan.advanceAmount,
      allocations: plan.allocations,
    };
  });
}

export async function autoAllocateAdvance(customerId: string): Promise<{
  allocatedTotal: string;
  allocationsCreated: number;
  affectedReceivableIds: string[];
}> {
  return db.$transaction(async (tx) => {
    const customer = await tx.customer.findFirst({
      where: { id: customerId, deletedAt: null },
      select: { id: true },
    });
    if (!customer) {
      throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
    }

    const incomeTxs = await tx.transaction.findMany({
      where: {
        customerId,
        type: "INCOME",
        status: "POSTED",
        deletedAt: null,
        reversesId: null,
        reversedBy: { is: null },
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        amount: true,
        allocations: {
          where: { reversedAt: null },
          select: { amount: true },
        },
      },
    });

    const txPools: Array<{ id: string; available: Decimal }> = [];
    for (const item of incomeTxs) {
      const allocated = item.allocations.reduce(
        (acc, a) => acc.plus(toMoney(a.amount.toString())),
        toMoney("0"),
      );
      const unallocated = toMoney(item.amount.toString())
        .minus(allocated)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      if (unallocated.gt(0)) {
        txPools.push({ id: item.id, available: unallocated });
      }
    }

    const openReceivables = await loadOpenReceivablesInTx(tx, customerId);
    const sortedReceivables = [...openReceivables].sort((a, b) => {
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

    const toCreate: Array<{
      transactionId: string;
      receivableId: string;
      amount: Prisma.Decimal;
    }> = [];
    const affected = new Set<string>();
    let allocatedTotal = toMoney("0");

    for (const rec of sortedReceivables) {
      let rem = toMoney(rec.remainingAmount);
      for (const pool of txPools) {
        if (rem.lte(0)) break;
        if (pool.available.lte(0)) continue;
        const take = Decimal.min(rem, pool.available).toDecimalPlaces(
          2,
          Decimal.ROUND_HALF_UP,
        );
        if (take.gt(0)) {
          toCreate.push({
            transactionId: pool.id,
            receivableId: rec.id,
            amount: new Prisma.Decimal(take.toFixed(2)),
          });
          pool.available = pool.available.minus(take);
          rem = rem.minus(take);
          allocatedTotal = allocatedTotal.plus(take);
          affected.add(rec.id);
        }
      }
    }

    if (toCreate.length === 0) {
      throw new AppError(
        "VALIDATION",
        "Mahsup edilecek uygun avans veya açık alacak bulunamadı.",
      );
    }

    await tx.allocation.createMany({ data: toCreate });

    return {
      allocatedTotal: allocatedTotal.toFixed(2),
      allocationsCreated: toCreate.length,
      affectedReceivableIds: [...affected],
    };
  });
}

export async function reverseTransaction(
  id: string,
  reason: string,
  actorId: string,
): Promise<{
  reversalId: string;
  originalId: string;
  amount: string;
  reversedAllocationCount: number;
}> {
  return db.$transaction(async (tx) => {
    const original = await tx.transaction.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        type: true,
        status: true,
        category: true,
        amount: true,
        date: true,
        method: true,
        customerId: true,
        description: true,
        reversesId: true,
        reversedBy: { select: { id: true } },
      },
    });

    if (!original) {
      throw new AppError("NOT_FOUND", "İşlem kaydı bulunamadı.");
    }
    if (original.status === "DRAFT") {
      throw new AppError(
        "VALIDATION",
        "Taslak kayıtlar için ters kayıt yerine taslak iptali kullanın.",
      );
    }
    if (original.reversesId) {
      throw new AppError("CONFLICT", "Ters kayıt satırı yeniden ters kayıt edilemez.");
    }
    if (original.reversedBy) {
      throw new AppError("CONFLICT", "Bu işlem için zaten ters kayıt oluşturulmuş.");
    }

    await assertMonthNotLocked(original.date, tx);

    const reversal = await tx.transaction.create({
      data: {
        type: original.type,
        status: "POSTED",
        category: original.category,
        amount: original.amount,
        date: original.date,
        method: original.method,
        customerId: original.customerId,
        description: `Ters kayıt: ${original.description || original.category}`,
        reversesId: original.id,
        reversalReason: reason.trim(),
        createdById: actorId,
      },
      select: { id: true },
    });

    const updatedAllocs = await tx.allocation.updateMany({
      where: { transactionId: original.id, reversedAt: null },
      data: {
        reversedAt: new Date(),
        reversalTransactionId: reversal.id,
      },
    });

    return {
      reversalId: reversal.id,
      originalId: original.id,
      amount: toMoney(original.amount.toString()).toFixed(2),
      reversedAllocationCount: updatedAllocs.count,
    };
  });
}
