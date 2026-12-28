"use server";

import Decimal from "decimal.js";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parseDateOnly } from "@/lib/date";
import {
  DASHBOARD_CACHE_TAG,
  FINANCE_CACHE_TAG,
} from "@/lib/finance-constants";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { getEffectiveOrganizationId } from "@/server/dal/guards";

const createManualReceivableSchema = z
  .object({
    customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
    amount: z
      .string()
      .trim()
      .min(1, "Tutar zorunludur.")
      .transform((val) => val.replace(/\s+/g, "").replace(",", "."))
      .refine((val) => {
        try {
          const d = new Decimal(val);
          return d.isFinite() && d.gt(0) && d.lte("10000000");
        } catch {
          return false;
        }
      }, "Geçerli ve 0'dan büyük bir tutar girin (örn. 1250,00).")
      .transform((val) =>
        new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
      ),
    description: z
      .string()
      .trim()
      .min(2, "Açıklama en az 2 karakter olmalıdır.")
      .max(240, "Açıklama en fazla 240 karakter olabilir."),
    dueType: z.enum(["ON_DELIVERY", "FIXED", "AT_HARVEST"]).default("ON_DELIVERY"),
    dueDate: z
      .string()
      .trim()
      .optional()
      .default("")
      .transform((v) => v || null),
  })
  .superRefine((data, ctx) => {
    if (data.dueType === "FIXED" && !data.dueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Sabit vade seçildiğinde vade tarihi zorunludur.",
      });
    }
    if (data.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Tarih YYYY-AA-GG biçiminde olmalıdır.",
      });
    }
  });

const createManualReceivableHandler = safeAction({
  schema: createManualReceivableSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    const organizationId = getEffectiveOrganizationId(user);
    const customer = await db.customer.findFirst({
      where: {
        id: input.customerId,
        deletedAt: null,
        OR: [
          { organizationId },
          { appointments: { some: { organizationId, deletedAt: null } } },
        ],
      },
      select: { id: true, fullName: true },
    });

    if (!customer) {
      throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
    }

    const created = await db.receivable.create({
      data: {
        organizationId,
        operationId: null,
        customerId: customer.id,
        totalAmount: new Prisma.Decimal(input.amount),
        description: input.description,
        dueType: input.dueType,
        dueDate:
          input.dueType === "FIXED" && input.dueDate
            ? parseDateOnly(input.dueDate)
            : null,
      },
      select: { id: true, totalAmount: true, description: true, dueType: true },
    });

    setAudit({
      action: "MANUAL_RECEIVABLE_CREATED",
      entity: "Receivable",
      entityId: created.id,
      newData: {
        customerId: customer.id,
        totalAmount: created.totalAmount.toFixed(2),
        description: created.description,
        dueType: created.dueType,
      },
    });

    revalidateTag(DASHBOARD_CACHE_TAG, "max");
    revalidateTag(FINANCE_CACHE_TAG, "max");
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/customers");
    revalidatePath(`/dashboard/customers/${customer.id}`);
    revalidatePath("/dashboard/payments");
    revalidatePath("/portal/payments");

    return { id: created.id, amount: created.totalAmount.toFixed(2) };
  },
});

export async function createManualReceivableAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string; amount: string }>> {
  return createManualReceivableHandler(rawInput);
}
