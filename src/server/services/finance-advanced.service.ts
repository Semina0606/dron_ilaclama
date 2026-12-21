import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  getIstanbulTodayString,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import { TRANSACTION_RECEIPT_OWNER_TYPE } from "@/lib/finance-constants";
import { toMoney } from "@/lib/finance-math";
import type { CreateRecurringExpenseInput } from "@/lib/validators/finance";
import { AppError } from "@/server/action";
import type { SessionUser } from "@/server/dal/guards";
import { assertMonthNotLocked } from "@/server/services/period-lock.service";
import {
  getSignedFileUrl,
  uploadPrivateFile,
} from "@/server/services/storage.service";

export async function updateCheckStatusRecord(params: {
  transactionId: string;
  checkStatus: "CASHED" | "BOUNCED";
  reason?: string;
  actorId: string;
}): Promise<{
  transactionId: string;
  checkStatus: "CASHED" | "BOUNCED";
  reversalId: string | null;
  reopenedAllocations: number;
}> {
  return db.$transaction(async (tx) => {
    const existing = await tx.transaction.findFirst({
      where: { id: params.transactionId, deletedAt: null },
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
        checkNo: true,
        checkStatus: true,
        reversesId: true,
        reversedBy: { select: { id: true } },
      },
    });

    if (!existing) {
      throw new AppError("NOT_FOUND", "Çek işlemi bulunamadı.");
    }
    if (existing.method !== "CHECK") {
      throw new AppError("VALIDATION", "Bu işlem bir çek ödemesi değil.");
    }
    if (existing.reversesId) {
      throw new AppError("CONFLICT", "Ters kayıt satırının çek durumu değiştirilemez.");
    }
    if (existing.checkStatus === "BOUNCED") {
      throw new AppError("CONFLICT", "Bu çek zaten karşılıksız olarak işaretlenmiş.");
    }
    if (existing.checkStatus === params.checkStatus) {
      throw new AppError("CONFLICT", "Çek zaten bu durumda.");
    }

    if (params.checkStatus === "CASHED") {
      await tx.transaction.update({
        where: { id: existing.id },
        data: { checkStatus: "CASHED" },
      });
      return {
        transactionId: existing.id,
        checkStatus: "CASHED",
        reversalId: null,
        reopenedAllocations: 0,
      };
    }

    if (existing.reversedBy) {
      throw new AppError("CONFLICT", "Bu işlem için zaten ters kayıt mevcut.");
    }

    const todayStr = getIstanbulTodayString();
    await assertMonthNotLocked(todayStr, tx);

    await tx.transaction.update({
      where: { id: existing.id },
      data: { checkStatus: "BOUNCED" },
    });

    const reasonText = params.reason?.trim() || "Karşılıksız çek";
    const reversal = await tx.transaction.create({
      data: {
        type: existing.type,
        status: "POSTED",
        category: existing.category,
        amount: existing.amount,
        date: parseDateOnly(todayStr),
        method: "CHECK",
        customerId: existing.customerId,
        description: `Karşılıksız çek ters kaydı (${existing.checkNo ?? "-"}): ${existing.description || existing.category}`,
        checkNo: existing.checkNo,
        checkStatus: "BOUNCED",
        reversesId: existing.id,
        reversalReason: reasonText,
        createdById: params.actorId,
      },
      select: { id: true },
    });

    const reopened = await tx.allocation.updateMany({
      where: { transactionId: existing.id, reversedAt: null },
      data: {
        reversedAt: new Date(),
        reversalTransactionId: reversal.id,
      },
    });

    return {
      transactionId: existing.id,
      checkStatus: "BOUNCED",
      reversalId: reversal.id,
      reopenedAllocations: reopened.count,
    };
  });
}

export async function setReceivableDueDateRecord(
  receivableId: string,
  dueDateStr: string,
): Promise<{ id: string; dueDate: string }> {
  const existing = await db.receivable.findFirst({
    where: { id: receivableId, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Alacak kaydı bulunamadı.");
  }

  await db.receivable.update({
    where: { id: existing.id },
    data: {
      dueType: "FIXED",
      dueDate: parseDateOnly(dueDateStr),
    },
  });

  return { id: existing.id, dueDate: dueDateStr };
}

export async function createRecurringExpenseRecord(
  input: CreateRecurringExpenseInput,
  actorId: string,
): Promise<{ id: string }> {
  if (input.endsOn && input.endsOn < input.startsOn) {
    throw new AppError(
      "VALIDATION",
      "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    );
  }
  const amount = toMoney(input.amount);
  const row = await db.recurringExpense.create({
    data: {
      title: input.title,
      category: input.category,
      amount: new Prisma.Decimal(amount.toFixed(2)),
      method: input.method,
      dayOfMonth: input.dayOfMonth,
      startsOn: parseDateOnly(input.startsOn),
      endsOn: input.endsOn ? parseDateOnly(input.endsOn) : null,
      description: input.description,
      createdById: actorId,
    },
    select: { id: true },
  });
  return row;
}

export async function toggleRecurringExpenseRecord(
  id: string,
  isActive: boolean,
): Promise<{ id: string; isActive: boolean }> {
  const existing = await db.recurringExpense.findFirst({
    where: { id, deletedAt: null },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Tekrarlayan gider kuralı bulunamadı.");
  }
  await db.recurringExpense.update({
    where: { id: existing.id },
    data: { isActive },
  });
  return { id: existing.id, isActive };
}

/**
 * Cron job: gunun ay gunune denk gelen aktif tekrarlayan giderlerden
 * idempotent (lastRunOn ayni ayda ise atla) taslak (DRAFT) gider kayitlari olusturur.
 */
export async function runRecurringExpensesForDate(
  dateStr: string = getIstanbulTodayString(),
): Promise<{ processed: number; createdDraftIds: string[]; skipped: number }> {
  const targetDate = parseDateOnly(dateStr);
  const targetMonth = dateStr.slice(0, 7);
  const dayOfMonth = targetDate.getUTCDate();

  const rules = await db.recurringExpense.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      dayOfMonth,
      startsOn: { lte: targetDate },
      OR: [{ endsOn: null }, { endsOn: { gte: targetDate } }],
    },
    select: {
      id: true,
      title: true,
      category: true,
      amount: true,
      method: true,
      description: true,
      lastRunOn: true,
    },
  });

  const createdDraftIds: string[] = [];
  let skipped = 0;

  for (const rule of rules) {
    if (rule.lastRunOn && toDateOnlyString(rule.lastRunOn).slice(0, 7) === targetMonth) {
      skipped += 1;
      continue;
    }

    const createdId = await db.$transaction(async (tx) => {
      // Idempotency double-check inside transaction
      const fresh = await tx.recurringExpense.findUnique({
        where: { id: rule.id },
        select: { lastRunOn: true },
      });
      if (
        fresh?.lastRunOn &&
        toDateOnlyString(fresh.lastRunOn).slice(0, 7) === targetMonth
      ) {
        return null;
      }

      const draft = await tx.transaction.create({
        data: {
          type: "EXPENSE",
          status: "DRAFT",
          category: rule.category,
          amount: rule.amount,
          date: targetDate,
          method: rule.method,
          description: rule.description
            ? `${rule.title} — ${rule.description}`
            : rule.title,
          recurringExpenseId: rule.id,
        },
        select: { id: true },
      });

      await tx.recurringExpense.update({
        where: { id: rule.id },
        data: { lastRunOn: targetDate },
      });

      return draft.id;
    });

    if (createdId) {
      createdDraftIds.push(createdId);
    } else {
      skipped += 1;
    }
  }

  return {
    processed: rules.length,
    createdDraftIds,
    skipped,
  };
}

export async function approveDraftExpenseRecord(params: {
  id: string;
  amount: string;
  date: string;
  method: "CASH" | "BANK_TRANSFER" | "CREDIT_CARD" | "CHECK";
  description: string;
  actorId: string;
}): Promise<{ id: string; amount: string }> {
  await assertMonthNotLocked(params.date);

  const existing = await db.transaction.findFirst({
    where: { id: params.id, deletedAt: null },
    select: { id: true, status: true, type: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Taslak gider kaydı bulunamadı.");
  }
  if (existing.status !== "DRAFT") {
    throw new AppError("CONFLICT", "Bu kayıt zaten onaylanmış.");
  }

  const amount = toMoney(params.amount);
  await db.transaction.update({
    where: { id: existing.id },
    data: {
      status: "POSTED",
      amount: new Prisma.Decimal(amount.toFixed(2)),
      date: parseDateOnly(params.date),
      method: params.method,
      description: params.description,
      createdById: params.actorId,
    },
  });

  return { id: existing.id, amount: amount.toFixed(2) };
}

export async function discardDraftExpenseRecord(
  id: string,
  reason: string,
): Promise<{ id: string }> {
  const existing = await db.transaction.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, status: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Taslak gider kaydı bulunamadı.");
  }
  if (existing.status !== "DRAFT") {
    throw new AppError(
      "CONFLICT",
      "Onaylanmış işlemler silinemez; ters kayıt oluşturun.",
    );
  }
  await db.transaction.update({
    where: { id: existing.id },
    data: { deletedAt: new Date(), reversalReason: reason.trim() },
  });
  return { id: existing.id };
}

export async function uploadTransactionReceiptRecord(params: {
  transactionId: string;
  buffer: Buffer;
  actor: SessionUser;
}): Promise<{ fileId: string; url: string; mime: string }> {
  const txRow = await db.transaction.findFirst({
    where: { id: params.transactionId, deletedAt: null },
    select: { id: true, date: true },
  });
  if (!txRow) {
    throw new AppError("NOT_FOUND", "İşlem kaydı bulunamadı.");
  }
  await assertMonthNotLocked(txRow.date);

  const asset = await uploadPrivateFile({
    buffer: params.buffer,
    ownerType: TRANSACTION_RECEIPT_OWNER_TYPE,
    ownerId: txRow.id,
    uploadedById: params.actor.id,
  });

  await db.transaction.update({
    where: { id: txRow.id },
    data: { receiptFileId: asset.id },
  });

  const signed = await getSignedFileUrl({
    fileId: asset.id,
    actor: params.actor,
    canAccess: (_a, actor) => actor.role === "ADMIN",
  });

  return { fileId: asset.id, url: signed.url, mime: signed.mime };
}

export async function getTransactionReceiptSignedUrlRecord(params: {
  transactionId: string;
  actor: SessionUser;
}): Promise<{ url: string; mime: string; expiresInSec: number }> {
  const txRow = await db.transaction.findFirst({
    where: { id: params.transactionId, deletedAt: null },
    select: { receiptFileId: true },
  });
  if (!txRow?.receiptFileId) {
    throw new AppError("NOT_FOUND", "Bu işleme ait fiş/fatura bulunamadı.");
  }

  return getSignedFileUrl({
    fileId: txRow.receiptFileId,
    actor: params.actor,
    canAccess: (_a, actor) => actor.role === "ADMIN",
  });
}
