import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import type { PaymentMethodValue } from "@/lib/finance-constants";
import {
  getCustomerStatement,
  type CustomerStatementDTO,
} from "@/server/services/finance-reports.service";

export interface PortalPaymentsData {
  customerId: string;
  statement: CustomerStatementDTO | null;
  receipts: Array<{
    id: string;
    date: string;
    amount: string;
    method: PaymentMethodValue;
    description: string;
  }>;
}

export async function getPortalCustomerPaymentsData(
  userId: string,
): Promise<PortalPaymentsData | null> {
  const customer = await db.customer.findFirst({
    where: { userId, deletedAt: null },
    select: { id: true },
  });

  if (!customer) {
    return null;
  }

  const [statement, incomeRows] = await Promise.all([
    getCustomerStatement(customer.id),
    db.transaction.findMany({
      where: {
        customerId: customer.id,
        type: "INCOME",
        status: "POSTED",
        deletedAt: null,
        reversesId: null,
      },
      orderBy: { date: "desc" },
      take: 30,
      select: {
        id: true,
        date: true,
        amount: true,
        method: true,
        description: true,
      },
    }),
  ]);

  return {
    customerId: customer.id,
    statement,
    receipts: incomeRows.map((row) => ({
      id: row.id,
      date: toDateOnlyString(row.date),
      amount: row.amount.toFixed(2),
      method: row.method as PaymentMethodValue,
      description: row.description,
    })),
  };
}
