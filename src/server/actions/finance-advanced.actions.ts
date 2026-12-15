"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import {
  DASHBOARD_CACHE_TAG,
  FINANCE_CACHE_TAG,
} from "@/lib/finance-constants";
import {
  approveDraftTransactionSchema,
  createRecurringExpenseSchema,
  discardDraftTransactionSchema,
  lockPeriodSchema,
  setReceivableDueDateSchema,
  toggleRecurringExpenseSchema,
  unlockPeriodSchema,
  updateCheckStatusSchema,
} from "@/lib/validators/finance";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { AuthError, requireRole } from "@/server/dal/guards";
import {
  approveDraftExpenseRecord,
  createRecurringExpenseRecord,
  discardDraftExpenseRecord,
  getTransactionReceiptSignedUrlRecord,
  setReceivableDueDateRecord,
  toggleRecurringExpenseRecord,
  updateCheckStatusRecord,
  uploadTransactionReceiptRecord,
} from "@/server/services/finance-advanced.service";
import {
  lockPeriodRecord,
  unlockPeriodRecord,
} from "@/server/services/period-lock.service";

function revalidateAllFinance() {
  revalidateTag(FINANCE_CACHE_TAG, { expire: 0 });
  revalidateTag(DASHBOARD_CACHE_TAG, { expire: 0 });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/customers");
}

const updateCheckStatusHandler = safeAction({
  schema: updateCheckStatusSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const res = await updateCheckStatusRecord({
      transactionId: input.transactionId,
      checkStatus: input.checkStatus,
      reason: input.reason,
      actorId: user.id,
    });

    setAudit({
      action:
        input.checkStatus === "BOUNCED"
          ? "FINANCE_CHECK_BOUNCED"
          : "FINANCE_CHECK_CASHED",
      entity: "Transaction",
      entityId: res.transactionId,
      newData: {
        checkStatus: res.checkStatus,
        reversalId: res.reversalId,
        reopenedAllocations: res.reopenedAllocations,
        reason: input.reason ?? null,
      },
    });

    revalidateAllFinance();
    return res;
  },
});

export async function updateCheckStatusAction(rawInput: unknown) {
  return updateCheckStatusHandler(rawInput);
}

const setReceivableDueDateHandler = safeAction({
  schema: setReceivableDueDateSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await setReceivableDueDateRecord(
      input.receivableId,
      input.dueDate,
    );
    setAudit({
      action: "FINANCE_RECEIVABLE_DUE_SET",
      entity: "Receivable",
      entityId: res.id,
      newData: { dueType: "FIXED", dueDate: res.dueDate },
    });
    revalidateAllFinance();
    return res;
  },
});

export async function setReceivableDueDateAction(rawInput: unknown) {
  return setReceivableDueDateHandler(rawInput);
}

const createRecurringExpenseHandler = safeAction({
  schema: createRecurringExpenseSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const res = await createRecurringExpenseRecord(input, user.id);
    setAudit({
      action: "FINANCE_RECURRING_CREATED",
      entity: "RecurringExpense",
      entityId: res.id,
      newData: {
        title: input.title,
        category: input.category,
        amount: input.amount,
        dayOfMonth: input.dayOfMonth,
      },
    });
    revalidateAllFinance();
    return res;
  },
});

export async function createRecurringExpenseAction(rawInput: unknown) {
  return createRecurringExpenseHandler(rawInput);
}

const toggleRecurringExpenseHandler = safeAction({
  schema: toggleRecurringExpenseSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await toggleRecurringExpenseRecord(input.id, input.isActive);
    setAudit({
      action: "FINANCE_RECURRING_TOGGLED",
      entity: "RecurringExpense",
      entityId: res.id,
      newData: { isActive: res.isActive },
    });
    revalidateAllFinance();
    return res;
  },
});

export async function toggleRecurringExpenseAction(rawInput: unknown) {
  return toggleRecurringExpenseHandler(rawInput);
}

const approveDraftExpenseHandler = safeAction({
  schema: approveDraftTransactionSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const res = await approveDraftExpenseRecord({
      ...input,
      actorId: user.id,
    });
    setAudit({
      action: "FINANCE_DRAFT_APPROVED",
      entity: "Transaction",
      entityId: res.id,
      newData: { amount: res.amount, date: input.date, method: input.method },
    });
    revalidateAllFinance();
    return res;
  },
});

export async function approveDraftExpenseAction(rawInput: unknown) {
  return approveDraftExpenseHandler(rawInput);
}

const discardDraftExpenseHandler = safeAction({
  schema: discardDraftTransactionSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const res = await discardDraftExpenseRecord(input.id, input.reason);
    setAudit({
      action: "FINANCE_DRAFT_DISCARDED",
      entity: "Transaction",
      entityId: res.id,
      newData: { reason: input.reason },
    });
    revalidateAllFinance();
    return res;
  },
});

export async function discardDraftExpenseAction(rawInput: unknown) {
  return discardDraftExpenseHandler(rawInput);
}

const lockPeriodHandler = safeAction({
  schema: lockPeriodSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const res = await lockPeriodRecord(input.month, user.id, input.note);
    setAudit({
      action: "FINANCE_PERIOD_LOCKED",
      entity: "PeriodLock",
      entityId: res.id,
      newData: { month: res.month, note: input.note ?? null },
    });
    revalidateAllFinance();
    return res;
  },
});

export async function lockPeriodAction(rawInput: unknown) {
  return lockPeriodHandler(rawInput);
}

const unlockPeriodHandler = safeAction({
  schema: unlockPeriodSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const res = await unlockPeriodRecord(input.month, user.id, input.reason);
    setAudit({
      action: "FINANCE_PERIOD_UNLOCKED",
      entity: "PeriodLock",
      entityId: res.id,
      newData: { month: res.month, reason: input.reason },
    });
    revalidateAllFinance();
    return res;
  },
});

export async function unlockPeriodAction(rawInput: unknown) {
  return unlockPeriodHandler(rawInput);
}

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

const uploadReceiptSchema = z.object({
  transactionId: z.string().trim().min(1, "İşlem kimliği zorunludur."),
  bytes: z
    .instanceof(Buffer)
    .refine((b) => b.byteLength > 0, "Fiş dosyası boş olamaz.")
    .refine(
      (b) => b.byteLength <= MAX_RECEIPT_BYTES,
      "Fiş dosyası en fazla 5 MB olabilir.",
    ),
});

const uploadReceiptHandler = safeAction({
  schema: uploadReceiptSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const res = await uploadTransactionReceiptRecord({
      transactionId: input.transactionId,
      buffer: input.bytes,
      actor: user,
    });
    setAudit({
      action: "FINANCE_RECEIPT_UPLOADED",
      entity: "Transaction",
      entityId: input.transactionId,
      newData: { fileId: res.fileId, mime: res.mime },
    });
    revalidatePath("/dashboard/finance");
    return res;
  },
});

export async function uploadTransactionReceiptAction(
  formData: FormData,
): Promise<ActionResult<{ fileId: string; url: string; mime: string }>> {
  try {
    await requireRole(["ADMIN"]);
  } catch (err) {
    if (err instanceof AuthError) {
      return { ok: false, error: { code: err.code, message: err.message } };
    }
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Oturum açmanız gerekiyor." },
    };
  }
  const transactionId = formData.get("transactionId");
  const file = formData.get("receipt");
  if (typeof transactionId !== "string" || !transactionId.trim()) {
    return {
      ok: false,
      error: { code: "VALIDATION", message: "İşlem kimliği eksik." },
    };
  }
  if (!(file instanceof File)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Lütfen yüklemek için bir fiş/fotoğraf seçin.",
      },
    };
  }
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Dosya boş olamaz ve en fazla 5 MB olabilir.",
      },
    };
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  return uploadReceiptHandler({ transactionId, bytes });
}

const getReceiptUrlSchema = z.object({
  transactionId: z.string().trim().min(1),
});

const getReceiptUrlHandler = safeAction({
  schema: getReceiptUrlSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    return getTransactionReceiptSignedUrlRecord({
      transactionId: input.transactionId,
      actor: user,
    });
  },
});

export async function getTransactionReceiptUrlAction(rawInput: unknown) {
  return getReceiptUrlHandler(rawInput);
}
