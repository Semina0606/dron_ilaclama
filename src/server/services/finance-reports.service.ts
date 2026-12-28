import Decimal from "decimal.js";
import { db } from "@/lib/db";
import { getIstanbulTodayString, toDateOnlyString } from "@/lib/date";
import type {
  CheckStatusValue,
  PaymentMethodValue,
} from "@/lib/finance-constants";
import {
  diffDaysDateOnly,
  resolveAgingBucket,
  toMoney,
  type AgingBucketKey,
} from "@/lib/finance-math";
import {
  listReceivables,
  type ReceivableRowDTO,
} from "@/server/services/finance-query.service";
import {
  suggestAdvanceAllocation,
  type AdvanceSuggestion,
} from "@/server/services/finance.service";

export interface CustomerBalanceDTO {
  customerId: string;
  totalReceivables: string;
  totalPayments: string;
  /** Pozitif = musteri borclu, negatif = musteri lehine avans */
  balance: string;
  isAdvance: boolean;
}

export async function getCustomerBalancesMap(
  customerIds?: string[],
): Promise<Map<string, CustomerBalanceDTO>> {
  const recWhere = {
    deletedAt: null,
    ...(customerIds ? { customerId: { in: customerIds } } : {}),
  };
  const txBaseWhere = {
    type: "INCOME" as const,
    status: "POSTED" as const,
    deletedAt: null,
    customerId: customerIds ? { in: customerIds } : { not: null },
  };

  const [recSums, txPosSums, txRevSums] = await Promise.all([
    db.receivable.groupBy({
      by: ["customerId"],
      where: recWhere,
      _sum: { totalAmount: true },
    }),
    db.transaction.groupBy({
      by: ["customerId"],
      where: { ...txBaseWhere, reversesId: null },
      _sum: { amount: true },
    }),
    db.transaction.groupBy({
      by: ["customerId"],
      where: { ...txBaseWhere, reversesId: { not: null } },
      _sum: { amount: true },
    }),
  ]);

  const idSet = new Set<string>(customerIds ?? []);
  for (const r of recSums) idSet.add(r.customerId);
  for (const t of txPosSums) if (t.customerId) idSet.add(t.customerId);
  for (const t of txRevSums) if (t.customerId) idSet.add(t.customerId);

  const recMap = new Map<string, Decimal>(
    recSums.map((r) => [
      r.customerId,
      toMoney(r._sum.totalAmount?.toString() ?? "0"),
    ]),
  );
  const posMap = new Map<string, Decimal>(
    txPosSums
      .filter((t): t is typeof t & { customerId: string } => Boolean(t.customerId))
      .map((t) => [t.customerId, toMoney(t._sum.amount?.toString() ?? "0")]),
  );
  const revMap = new Map<string, Decimal>(
    txRevSums
      .filter((t): t is typeof t & { customerId: string } => Boolean(t.customerId))
      .map((t) => [t.customerId, toMoney(t._sum.amount?.toString() ?? "0")]),
  );

  const result = new Map<string, CustomerBalanceDTO>();
  for (const id of idSet) {
    const totalRec = recMap.get(id) ?? toMoney("0");
    const totalPay = (posMap.get(id) ?? toMoney("0")).minus(
      revMap.get(id) ?? toMoney("0"),
    );
    const bal = totalRec.minus(totalPay).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    result.set(id, {
      customerId: id,
      totalReceivables: totalRec.toFixed(2),
      totalPayments: totalPay.toFixed(2),
      balance: bal.toFixed(2),
      isAdvance: bal.lt(0),
    });
  }

  return result;
}

export interface StatementLineDTO {
  id: string;
  date: string;
  kind: "RECEIVABLE" | "PAYMENT" | "REVERSAL";
  description: string;
  debit: string; // borc (+)
  credit: string; // alacak / odeme (-)
  runningBalance: string;
  method: PaymentMethodValue | null;
}

export interface CustomerStatementDTO {
  customerId: string;
  customerName: string;
  customerPhone: string;
  totalReceivables: string;
  totalPayments: string;
  balance: string;
  isAdvance: boolean;
  lines: StatementLineDTO[];
  openReceivables: ReceivableRowDTO[];
  advanceSuggestion: AdvanceSuggestion;
}

export async function getCustomerStatement(
  customerId: string,
): Promise<CustomerStatementDTO | null> {
  const customer = await db.customer.findFirst({
    where: { id: customerId, deletedAt: null },
    select: { id: true, fullName: true, phone: true },
  });
  if (!customer) return null;

  const [receivables, transactions, openReceivables, advanceSuggestion] =
    await Promise.all([
      db.receivable.findMany({
        where: { customerId, deletedAt: null },
        orderBy: [{ createdAt: "asc" }],
        select: {
          id: true,
          totalAmount: true,
          description: true,
          createdAt: true,
          operation: {
            select: {
              operationDate: true,
              sprayedDecare: true,
              field: { select: { name: true } },
            },
          },
        },
      }),
      db.transaction.findMany({
        where: {
          customerId,
          type: "INCOME",
          status: "POSTED",
          deletedAt: null,
        },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          date: true,
          amount: true,
          method: true,
          category: true,
          description: true,
          reversesId: true,
          createdAt: true,
        },
      }),
      listReceivables({ customerId, statusFilter: "OPEN" }),
      suggestAdvanceAllocation(customerId),
    ]);

  interface RawEntry {
    id: string;
    date: string;
    sortTime: number;
    kind: "RECEIVABLE" | "PAYMENT" | "REVERSAL";
    description: string;
    debit: Decimal;
    credit: Decimal;
    method: PaymentMethodValue | null;
  }

  const entries: RawEntry[] = [];
  for (const r of receivables) {
    const opDate = r.operation
      ? toDateOnlyString(r.operation.operationDate)
      : toDateOnlyString(r.createdAt);
    entries.push({
      id: `rec_${r.id}`,
      date: opDate,
      sortTime: r.createdAt.getTime(),
      kind: "RECEIVABLE",
      description: r.operation
        ? `Operasyon — ${r.operation.field.name} (${r.operation.sprayedDecare.toString()} dönüm)`
        : r.description || "Manuel Alacak",
      debit: toMoney(r.totalAmount.toString()),
      credit: toMoney("0"),
      method: null,
    });
  }
  for (const t of transactions) {
    const amt = toMoney(t.amount.toString());
    const isRev = Boolean(t.reversesId);
    entries.push({
      id: `tx_${t.id}`,
      date: toDateOnlyString(t.date),
      sortTime: t.createdAt.getTime(),
      kind: isRev ? "REVERSAL" : "PAYMENT",
      description: t.description || t.category,
      debit: isRev ? amt : toMoney("0"),
      credit: isRev ? toMoney("0") : amt,
      method: t.method,
    });
  }

  entries.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.sortTime - b.sortTime;
  });

  let running = toMoney("0");
  let totalRec = toMoney("0");
  let totalPay = toMoney("0");

  const lines: StatementLineDTO[] = entries.map((e) => {
    running = running.plus(e.debit).minus(e.credit);
    if (e.kind === "RECEIVABLE") totalRec = totalRec.plus(e.debit);
    if (e.kind === "PAYMENT") totalPay = totalPay.plus(e.credit);
    if (e.kind === "REVERSAL") totalPay = totalPay.minus(e.debit);
    return {
      id: e.id,
      date: e.date,
      kind: e.kind,
      description: e.description,
      debit: e.debit.toFixed(2),
      credit: e.credit.toFixed(2),
      runningBalance: running.toFixed(2),
      method: e.method,
    };
  });

  return {
    customerId: customer.id,
    customerName: customer.fullName,
    customerPhone: customer.phone,
    totalReceivables: totalRec.toFixed(2),
    totalPayments: totalPay.toFixed(2),
    balance: running.toFixed(2),
    isAdvance: running.lt(0),
    lines,
    openReceivables,
    advanceSuggestion,
  };
}

export interface AgingCustomerRowDTO {
  customerId: string;
  customerName: string;
  customerPhone: string;
  bucket0To30: string;
  bucket31To60: string;
  bucket61To90: string;
  bucket90Plus: string;
  totalOpen: string;
}

export interface ReceivablesAgingReportDTO {
  totals: Record<AgingBucketKey, string> & { grandTotal: string };
  customers: AgingCustomerRowDTO[];
}

export async function getReceivablesAgingReport(): Promise<ReceivablesAgingReportDTO> {
  const open = await listReceivables({ statusFilter: "OPEN", limit: 1000 });
  const totalsMap: Record<AgingBucketKey, Decimal> = {
    "0-30": toMoney("0"),
    "31-60": toMoney("0"),
    "61-90": toMoney("0"),
    "90+": toMoney("0"),
  };

  const byCustomer = new Map<
    string,
    {
      customerName: string;
      customerPhone: string;
      buckets: Record<AgingBucketKey, Decimal>;
      total: Decimal;
    }
  >();

  for (const r of open) {
    if (r.status === "AT_HARVEST") continue;
    const rem = toMoney(r.remainingAmount);
    if (rem.lte(0)) continue;
    const bucket = resolveAgingBucket(r.overdueDays);
    totalsMap[bucket] = totalsMap[bucket].plus(rem);

    const existing = byCustomer.get(r.customerId) ?? {
      customerName: r.customerName,
      customerPhone: r.customerPhone,
      buckets: {
        "0-30": toMoney("0"),
        "31-60": toMoney("0"),
        "61-90": toMoney("0"),
        "90+": toMoney("0"),
      },
      total: toMoney("0"),
    };
    existing.buckets[bucket] = existing.buckets[bucket].plus(rem);
    existing.total = existing.total.plus(rem);
    byCustomer.set(r.customerId, existing);
  }

  const grandTotal = totalsMap["0-30"]
    .plus(totalsMap["31-60"])
    .plus(totalsMap["61-90"])
    .plus(totalsMap["90+"]);

  const customers: AgingCustomerRowDTO[] = [...byCustomer.entries()]
    .sort((a, b) => b[1].total.comparedTo(a[1].total))
    .map(([customerId, info]) => ({
      customerId,
      customerName: info.customerName,
      customerPhone: info.customerPhone,
      bucket0To30: info.buckets["0-30"].toFixed(2),
      bucket31To60: info.buckets["31-60"].toFixed(2),
      bucket61To90: info.buckets["61-90"].toFixed(2),
      bucket90Plus: info.buckets["90+"].toFixed(2),
      totalOpen: info.total.toFixed(2),
    }));

  return {
    totals: {
      "0-30": totalsMap["0-30"].toFixed(2),
      "31-60": totalsMap["31-60"].toFixed(2),
      "61-90": totalsMap["61-90"].toFixed(2),
      "90+": totalsMap["90+"].toFixed(2),
      grandTotal: grandTotal.toFixed(2),
    },
    customers,
  };
}

export interface CheckRowDTO {
  id: string;
  type: "INCOME" | "EXPENSE";
  date: string;
  amount: string;
  customerId: string | null;
  customerName: string | null;
  checkNo: string;
  checkDueDate: string | null;
  checkStatus: CheckStatusValue;
  description: string;
  daysUntilDue: number | null;
  isDueSoon: boolean;
}

export async function listChecksReport(
  statusFilter?: CheckStatusValue | "ALL",
): Promise<CheckRowDTO[]> {
  const todayStr = getIstanbulTodayString();
  const rows = await db.transaction.findMany({
    where: {
      method: "CHECK",
      status: "POSTED",
      deletedAt: null,
      reversesId: null,
      ...(statusFilter && statusFilter !== "ALL"
        ? { checkStatus: statusFilter }
        : {}),
    },
    orderBy: [{ checkDueDate: "asc" }, { date: "desc" }],
    take: 200,
    select: {
      id: true,
      type: true,
      date: true,
      amount: true,
      customerId: true,
      customer: { select: { fullName: true } },
      checkNo: true,
      checkDueDate: true,
      checkStatus: true,
      description: true,
    },
  });

  return rows.map((r) => {
    const dueStr = r.checkDueDate ? toDateOnlyString(r.checkDueDate) : null;
    const daysUntilDue = dueStr ? diffDaysDateOnly(dueStr, todayStr) : null;
    const status = r.checkStatus ?? "PENDING";
    const isDueSoon =
      status === "PENDING" && daysUntilDue !== null && daysUntilDue <= 7;
    return {
      id: r.id,
      type: r.type,
      date: toDateOnlyString(r.date),
      amount: toMoney(r.amount.toString()).toFixed(2),
      customerId: r.customerId,
      customerName: r.customer?.fullName ?? null,
      checkNo: r.checkNo ?? "-",
      checkDueDate: dueStr,
      checkStatus: status,
      description: r.description,
      daysUntilDue,
      isDueSoon,
    };
  });
}

export interface RecurringExpenseDTO {
  id: string;
  title: string;
  category: string;
  amount: string;
  method: PaymentMethodValue;
  dayOfMonth: number;
  startsOn: string;
  endsOn: string | null;
  lastRunOn: string | null;
  isActive: boolean;
  description: string;
}

export interface DraftExpenseDTO {
  id: string;
  category: string;
  amount: string;
  date: string;
  method: PaymentMethodValue;
  description: string;
  recurringTitle: string | null;
}

export async function listRecurringAndDraftExpenses(): Promise<{
  rules: RecurringExpenseDTO[];
  drafts: DraftExpenseDTO[];
}> {
  const [rules, drafts] = await Promise.all([
    db.recurringExpense.findMany({
      where: { deletedAt: null },
      orderBy: [{ isActive: "desc" }, { dayOfMonth: "asc" }],
      take: 100,
      select: {
        id: true,
        title: true,
        category: true,
        amount: true,
        method: true,
        dayOfMonth: true,
        startsOn: true,
        endsOn: true,
        lastRunOn: true,
        isActive: true,
        description: true,
      },
    }),
    db.transaction.findMany({
      where: { status: "DRAFT", deletedAt: null },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 50,
      select: {
        id: true,
        category: true,
        amount: true,
        date: true,
        method: true,
        description: true,
        recurringExpense: { select: { title: true } },
      },
    }),
  ]);

  return {
    rules: rules.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      amount: toMoney(r.amount.toString()).toFixed(2),
      method: r.method,
      dayOfMonth: r.dayOfMonth,
      startsOn: toDateOnlyString(r.startsOn),
      endsOn: r.endsOn ? toDateOnlyString(r.endsOn) : null,
      lastRunOn: r.lastRunOn ? toDateOnlyString(r.lastRunOn) : null,
      isActive: r.isActive,
      description: r.description,
    })),
    drafts: drafts.map((d) => ({
      id: d.id,
      category: d.category,
      amount: toMoney(d.amount.toString()).toFixed(2),
      date: toDateOnlyString(d.date),
      method: d.method,
      description: d.description,
      recurringTitle: d.recurringExpense?.title ?? null,
    })),
  };
}
