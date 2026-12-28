import Decimal from "decimal.js";
import { Prisma } from "@/generated/prisma/client";
import { toDateOnlyString } from "@/lib/date";
import { db } from "@/lib/db";
import { formatMoneyTR } from "@/lib/format";
import { PricingError, splitTotalByVat } from "@/lib/pricing";
import type { UpdateOperationTotalInput } from "@/lib/validators/operation";
import { AppError } from "@/server/action";
import { createReceivableForOperationInTx } from "@/server/services/finance.service";
import { assertMonthNotLocked } from "@/server/services/period-lock.service";

export interface UpdateOperationTotalResult {
  id: string;
  customerId: string;
  status: string;
  oldSubtotal: string;
  oldVatAmount: string;
  oldTotalAmount: string;
  newSubtotal: string;
  newVatAmount: string;
  newTotalAmount: string;
}

export async function updateOperationTotalRecord(
  input: UpdateOperationTotalInput,
): Promise<UpdateOperationTotalResult> {
  const existing = await db.sprayingOperation.findFirst({
    where: { id: input.id, deletedAt: null },
    select: {
      id: true,
      customerId: true,
      status: true,
      operationDate: true,
      dueType: true,
      paymentDueDate: true,
      vatRateSnapshot: true,
      subtotal: true,
      vatAmount: true,
      totalAmount: true,
    },
  });

  if (!existing) {
    throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  }

  if (existing.status === "CANCELLED") {
    throw new AppError(
      "CONFLICT",
      "İptal edilmiş operasyonların tutarı değiştirilemez.",
    );
  }

  let split: { subtotal: string; vatAmount: string; totalAmount: string };
  try {
    split = splitTotalByVat(
      input.totalAmount,
      existing.vatRateSnapshot.toFixed(2),
    );
  } catch (err) {
    if (err instanceof PricingError) {
      throw new AppError("VALIDATION", err.message);
    }
    throw err;
  }

  const newTotalDec = new Decimal(split.totalAmount);
  const opDateStr = toDateOnlyString(existing.operationDate);

  await db.$transaction(async (tx) => {
    if (existing.status === "COMPLETED") {
      await assertMonthNotLocked(opDateStr, tx);
    }

    await tx.sprayingOperation.update({
      where: { id: existing.id },
      data: {
        subtotal: new Prisma.Decimal(split.subtotal),
        vatAmount: new Prisma.Decimal(split.vatAmount),
        totalAmount: new Prisma.Decimal(split.totalAmount),
        priceSource: "MANUAL_TOTAL",
      },
    });

    if (existing.status === "COMPLETED") {
      const rec = await tx.receivable.findUnique({
        where: { operationId: existing.id },
        select: { id: true, deletedAt: true },
      });

      if (rec && rec.deletedAt === null) {
        const allocAgg = await tx.allocation.aggregate({
          where: { receivableId: rec.id, reversedAt: null },
          _sum: { amount: true },
        });
        const allocatedSum = new Decimal(
          allocAgg._sum.amount?.toString() ?? "0",
        ).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

        if (newTotalDec.lt(allocatedSum)) {
          throw new AppError(
            "CONFLICT",
            `Yeni genel toplam, bu operasyona dağıtılmış tahsilat tutarından (${formatMoneyTR(allocatedSum.toFixed(2))}) küçük olamaz.`,
          );
        }

        if (newTotalDec.eq(0)) {
          await tx.receivable.update({
            where: { id: rec.id },
            data: { deletedAt: new Date() },
          });
        } else {
          await tx.receivable.update({
            where: { id: rec.id },
            data: {
              totalAmount: new Prisma.Decimal(split.totalAmount),
            },
          });
        }
      } else if (newTotalDec.gt(0)) {
        await createReceivableForOperationInTx(tx, {
          operationId: existing.id,
          customerId: existing.customerId,
          totalAmount: new Prisma.Decimal(split.totalAmount),
          dueType: existing.dueType,
          paymentDueDate: existing.paymentDueDate,
          operationDate: existing.operationDate,
        });
      }
    }
  });

  return {
    id: existing.id,
    customerId: existing.customerId,
    status: existing.status,
    oldSubtotal: existing.subtotal.toFixed(2),
    oldVatAmount: existing.vatAmount.toFixed(2),
    oldTotalAmount: existing.totalAmount.toFixed(2),
    newSubtotal: split.subtotal,
    newVatAmount: split.vatAmount,
    newTotalAmount: split.totalAmount,
  };
}
