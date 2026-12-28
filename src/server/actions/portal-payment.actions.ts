"use server";

import { Decimal } from "decimal.js";
import { z } from "zod";
import { db } from "@/lib/db";
import { PAYMENT_METHOD_LABELS } from "@/lib/finance-constants";
import { formatMoneyTR } from "@/lib/format";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { getEffectiveOrganizationId, requireCustomerId } from "@/server/dal/guards";
import { notifyStaffInApp } from "@/server/services/in-app-notification.service";

const portalPaymentNoticeSchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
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
  method: z.enum(["BANK_TRANSFER", "CASH", "CREDIT_CARD", "CHECK"]),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Tarih YYYY-AA-GG biçiminde olmalıdır."),
  note: z
    .string()
    .trim()
    .max(300, "Açıklama en fazla 300 karakter olabilir.")
    .optional()
    .default(""),
});

const submitNoticeHandler = safeAction({
  schema: portalPaymentNoticeSchema,
  roles: ["CUSTOMER"],
  handler: async ({ input, user, setAudit }) => {
    const { customerId } = await requireCustomerId();
    const targetOrganizationId =
      input.organizationId?.trim() || getEffectiveOrganizationId(user);

    const [targetOrg, customer] = await Promise.all([
      db.organization.findFirst({
        where: { id: targetOrganizationId, isActive: true },
        select: { id: true, name: true },
      }),
      db.customer.findUnique({
        where: { id: customerId },
        select: { id: true, fullName: true },
      }),
    ]);

    if (!targetOrg) {
      throw new AppError(
        "NOT_FOUND",
        "Seçilen yönetici / işletme bulunamadı veya aktif değil.",
      );
    }

    const methodLabel = PAYMENT_METHOD_LABELS[input.method];
    const amountLabel = formatMoneyTR(input.amount);
    const customerName = customer?.fullName || user?.name || "Müşteri";

    await notifyStaffInApp({
      organizationId: targetOrg.id,
      roles: ["ADMIN"],
      type: "SYSTEM",
      title: `Ödeme bildirimi: ${customerName} (${amountLabel})`,
      body: `${input.date} · ${methodLabel}${input.note ? ` — ${input.note}` : ""}`,
      href: `/dashboard/payments`,
    });

    setAudit({
      action: "PORTAL_PAYMENT_NOTICE_SUBMITTED",
      entity: "Customer",
      entityId: customerId,
      newData: {
        organizationId: targetOrg.id,
        amount: input.amount,
        method: input.method,
        date: input.date,
      },
    });

    return { ok: true as const, amount: input.amount, organizationName: targetOrg.name };
  },
});

export async function submitPortalPaymentNoticeAction(
  rawInput: unknown,
): Promise<ActionResult<{ ok: true; amount: string; organizationName: string }>> {
  return submitNoticeHandler(rawInput);
}
