"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import {
  DASHBOARD_CACHE_TAG,
  FINANCE_CACHE_TAG,
} from "@/lib/finance-constants";
import {
  addExpenseSchema,
  addIncomeSchema,
  autoAllocateAdvanceSchema,
  recordCustomerPaymentSchema,
  reverseTransactionSchema,
} from "@/lib/validators/finance";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import {
  listReceivables,
  type ReceivableRowDTO,
} from "@/server/services/finance-query.service";
import {
  addExpense,
  addIncome,
  autoAllocateAdvance,
  recordCustomerPayment,
  reverseTransaction,
  suggestAdvanceAllocation,
  type AdvanceSuggestion,
  type RecordPaymentResult,
} from "@/server/services/finance.service";

function revalidateFinanceCaches(customerId?: string | null) {
  revalidateTag(FINANCE_CACHE_TAG, { expire: 0 });
  revalidateTag(DASHBOARD_CACHE_TAG, { expire: 0 });
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/payments");
  revalidatePath("/dashboard/reports");
  revalidatePath("/dashboard/customers");
  if (customerId) {
    revalidatePath(`/dashboard/customers/${customerId}`);
  }
}

const addIncomeHandler = safeAction({
  schema: addIncomeSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const created = await addIncome(input, user.id);

    setAudit({
      action: "FINANCE_INCOME_CREATED",
      entity: "Transaction",
      entityId: created.id,
      newData: {
        type: "INCOME",
        category: input.category,
        amount: created.amount,
        date: input.date,
        method: input.method,
        customerId: input.customerId ?? null,
      },
    });

    revalidateFinanceCaches(input.customerId);
    return created;
  },
});

export async function addIncomeAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; amount: string }>> {
  return addIncomeHandler(rawInput);
}

const addExpenseHandler = safeAction({
  schema: addExpenseSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const created = await addExpense(input, user.id);

    setAudit({
      action: "FINANCE_EXPENSE_CREATED",
      entity: "Transaction",
      entityId: created.id,
      newData: {
        type: "EXPENSE",
        category: input.category,
        amount: created.amount,
        date: input.date,
        method: input.method,
      },
    });

    revalidateFinanceCaches();
    return created;
  },
});

export async function addExpenseAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; amount: string }>> {
  return addExpenseHandler(rawInput);
}

const recordCustomerPaymentHandler = safeAction({
  schema: recordCustomerPaymentSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const result = await recordCustomerPayment(input, user.id);

    setAudit({
      action: "FINANCE_PAYMENT_RECORDED",
      entity: "Transaction",
      entityId: result.transactionId,
      newData: {
        customerId: input.customerId,
        amount: result.amount,
        allocatedTotal: result.allocatedTotal,
        advanceAmount: result.advanceAmount,
        method: input.method,
        allocationCount: result.allocations.length,
      },
    });

    revalidateFinanceCaches(input.customerId);
    return result;
  },
});

export async function recordCustomerPaymentAction(
  rawInput: unknown,
): Promise<ActionResult<RecordPaymentResult>> {
  return recordCustomerPaymentHandler(rawInput);
}

const autoAllocateAdvanceHandler = safeAction({
  schema: autoAllocateAdvanceSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const result = await autoAllocateAdvance(input.customerId);

    setAudit({
      action: "FINANCE_ADVANCE_ALLOCATED",
      entity: "Customer",
      entityId: input.customerId,
      newData: {
        allocatedTotal: result.allocatedTotal,
        allocationsCreated: result.allocationsCreated,
        affectedReceivableIds: result.affectedReceivableIds,
      },
    });

    revalidateFinanceCaches(input.customerId);
    return result;
  },
});

export async function autoAllocateAdvanceAction(rawInput: unknown): Promise<
  ActionResult<{
    allocatedTotal: string;
    allocationsCreated: number;
    affectedReceivableIds: string[];
  }>
> {
  return autoAllocateAdvanceHandler(rawInput);
}

const reverseTransactionHandler = safeAction({
  schema: reverseTransactionSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    const result = await reverseTransaction(input.id, input.reason, user.id);

    setAudit({
      action: "FINANCE_TRANSACTION_REVERSED",
      entity: "Transaction",
      entityId: result.originalId,
      newData: {
        reversalId: result.reversalId,
        amount: result.amount,
        reason: input.reason,
        reversedAllocationCount: result.reversedAllocationCount,
      },
    });

    revalidateFinanceCaches();
    return result;
  },
});

export async function reverseTransactionAction(rawInput: unknown): Promise<
  ActionResult<{
    reversalId: string;
    originalId: string;
    amount: string;
    reversedAllocationCount: number;
  }>
> {
  return reverseTransactionHandler(rawInput);
}

const getCustomerOpenSchema = z.object({
  customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
});

const getCustomerOpenHandler = safeAction({
  schema: getCustomerOpenSchema,
  roles: ["ADMIN"],
  handler: async ({ input }) => {
    const [openReceivables, advanceSuggestion] = await Promise.all([
      listReceivables({ customerId: input.customerId, statusFilter: "OPEN" }),
      suggestAdvanceAllocation(input.customerId),
    ]);
    return { openReceivables, advanceSuggestion };
  },
});

export async function getCustomerOpenReceivablesAction(
  rawInput: unknown,
): Promise<
  ActionResult<{
    openReceivables: ReceivableRowDTO[];
    advanceSuggestion: AdvanceSuggestion;
  }>
> {
  return getCustomerOpenHandler(rawInput);
}
