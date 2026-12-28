import Decimal from "decimal.js";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { formatDecareTR, parseDateOnly, toDateOnlyString } from "@/lib/date";
import {
  CHECK_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/finance-constants";
import { toMoney } from "@/lib/finance-math";
import type { SessionUser } from "@/server/dal/guards";
import { assertReportsAdminAccess } from "@/server/services/reports.service";

export type LedgerScope = "ALL" | "RANGE";
export type LedgerKindFilter = "ALL" | "INCOME" | "EXPENSE" | "OPERATION";
export type LedgerEntryKind =
  | "INCOME"
  | "EXPENSE"
  | "DRAFT_EXPENSE"
  | "OPERATION";

export interface ReportsLedgerFilter {
  scope: LedgerScope;
  startDate: string;
  endDate: string;
  kind: LedgerKindFilter;
  query: string;
  page: number;
  pageSize?: number;
}

export interface CategoryTotalRowDTO {
  category: string;
  amount: string;
  count: number;
}

export interface ReportsLedgerItemDTO {
  id: string;
  sourceId: string;
  entryKind: LedgerEntryKind;
  date: string;
  sortTimestamp: number;
  title: string;
  customerId: string | null;
  customerName: string | null;
  description: string;
  detailLabel: string;
  badgeLabel: string;
  amount: string;
  isReversal: boolean;
  isReversed: boolean;
  operationStatus: string | null;
  pdfHref: string | null;
}

export interface ReportsFullLedgerDTO {
  filter: {
    scope: LedgerScope;
    startDate: string;
    endDate: string;
    kind: LedgerKindFilter;
    query: string;
  };
  totals: {
    totalIncome: string;
    incomeCount: number;
    totalExpense: string;
    expenseCount: number;
    netCash: string;
    draftExpenseTotal: string;
    draftExpenseCount: number;
    completedOperationTotal: string;
    completedOperationCount: number;
    plannedOperationTotal: string;
    plannedOperationCount: number;
  };
  incomeByCategory: CategoryTotalRowDTO[];
  expenseByCategory: CategoryTotalRowDTO[];
  items: ReportsLedgerItemDTO[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

const OP_STATUS_LABELS: Record<string, string> = {
  PLANNED: "Operasyon (Planlandı)",
  IN_PROGRESS: "Operasyon (Devam Ediyor)",
  COMPLETED: "Operasyon (Tamamlandı · Alacak)",
};

export async function getReportsFullLedger(
  filter: ReportsLedgerFilter,
  actor: SessionUser,
): Promise<ReportsFullLedgerDTO> {
  assertReportsAdminAccess(actor);

  const pageSize = Math.min(50, Math.max(5, filter.pageSize ?? 20));
  const requestedPage = Math.max(1, filter.page);
  const q = filter.query.trim();

  const dateWhere =
    filter.scope === "RANGE"
      ? {
          gte: parseDateOnly(filter.startDate),
          lte: parseDateOnly(filter.endDate),
        }
      : undefined;

  const baseTxScope: Prisma.TransactionWhereInput = {
    deletedAt: null,
    ...(dateWhere ? { date: dateWhere } : {}),
  };

  const baseOpScope: Prisma.SprayingOperationWhereInput = {
    deletedAt: null,
    status: { not: "CANCELLED" },
    ...(dateWhere ? { operationDate: dateWhere } : {}),
  };

  const [
    incPos,
    incRev,
    expPos,
    expRev,
    draftExpAgg,
    compOpAgg,
    planOpAgg,
    catPosGroups,
    catRevGroups,
  ] = await Promise.all([
    db.transaction.aggregate({
      where: { ...baseTxScope, status: "POSTED", type: "INCOME", reversesId: null },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.transaction.aggregate({
      where: { ...baseTxScope, status: "POSTED", type: "INCOME", reversesId: { not: null } },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: { ...baseTxScope, status: "POSTED", type: "EXPENSE", reversesId: null },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.transaction.aggregate({
      where: { ...baseTxScope, status: "POSTED", type: "EXPENSE", reversesId: { not: null } },
      _sum: { amount: true },
    }),
    db.transaction.aggregate({
      where: { ...baseTxScope, status: "DRAFT", type: "EXPENSE" },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.sprayingOperation.aggregate({
      where: { ...baseOpScope, status: "COMPLETED" },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    db.sprayingOperation.aggregate({
      where: { ...baseOpScope, status: { in: ["PLANNED", "IN_PROGRESS"] } },
      _sum: { totalAmount: true },
      _count: { id: true },
    }),
    db.transaction.groupBy({
      by: ["type", "category"],
      where: { ...baseTxScope, status: "POSTED", reversesId: null },
      _sum: { amount: true },
      _count: { id: true },
    }),
    db.transaction.groupBy({
      by: ["type", "category"],
      where: { ...baseTxScope, status: "POSTED", reversesId: { not: null } },
      _sum: { amount: true },
    }),
  ]);

  const totalIncomeDec = toMoney(incPos._sum.amount?.toString() ?? "0").minus(
    toMoney(incRev._sum.amount?.toString() ?? "0"),
  );
  const totalExpenseDec = toMoney(expPos._sum.amount?.toString() ?? "0").minus(
    toMoney(expRev._sum.amount?.toString() ?? "0"),
  );
  const netCashDec = totalIncomeDec.minus(totalExpenseDec);

  const revByTypeCat = new Map<string, Decimal>();
  for (const r of catRevGroups) {
    revByTypeCat.set(
      `${r.type}::${r.category}`,
      toMoney(r._sum.amount?.toString() ?? "0"),
    );
  }

  const incomeByCategory: CategoryTotalRowDTO[] = [];
  const expenseByCategory: CategoryTotalRowDTO[] = [];
  for (const g of catPosGroups) {
    const netAmt = toMoney(g._sum.amount?.toString() ?? "0").minus(
      revByTypeCat.get(`${g.type}::${g.category}`) ?? toMoney("0"),
    );
    if (netAmt.lte(0)) continue;
    const row: CategoryTotalRowDTO = {
      category: g.category,
      amount: netAmt.toFixed(2),
      count: g._count.id,
    };
    if (g.type === "INCOME") incomeByCategory.push(row);
    else expenseByCategory.push(row);
  }
  incomeByCategory.sort((a, b) => toMoney(b.amount).comparedTo(toMoney(a.amount)));
  expenseByCategory.sort((a, b) => toMoney(b.amount).comparedTo(toMoney(a.amount)));

  const includeTx = filter.kind === "ALL" || filter.kind === "INCOME" || filter.kind === "EXPENSE";
  const includeOp = filter.kind === "ALL" || filter.kind === "OPERATION";

  const txSearchWhere: Prisma.TransactionWhereInput = {
    ...baseTxScope,
    ...(filter.kind === "INCOME" ? { type: "INCOME", status: "POSTED" } : {}),
    ...(filter.kind === "EXPENSE" ? { type: "EXPENSE" } : {}),
    ...(q
      ? {
          OR: [
            { category: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
            { customer: { fullName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const opSearchWhere: Prisma.SprayingOperationWhereInput = {
    ...baseOpScope,
    ...(q
      ? {
          OR: [
            { notes: { contains: q, mode: "insensitive" } },
            { customer: { fullName: { contains: q, mode: "insensitive" } } },
            { field: { name: { contains: q, mode: "insensitive" } } },
            { field: { cropType: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [txTotal, opTotal] = await Promise.all([
    includeTx ? db.transaction.count({ where: txSearchWhere }) : Promise.resolve(0),
    includeOp ? db.sprayingOperation.count({ where: opSearchWhere }) : Promise.resolve(0),
  ]);

  const totalItems = txTotal + opTotal;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const fetchWindow = Math.min(500, safePage * pageSize);

  const [txRows, opRows] = await Promise.all([
    includeTx
      ? db.transaction.findMany({
          where: txSearchWhere,
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
          skip: includeOp ? 0 : (safePage - 1) * pageSize,
          take: includeOp ? fetchWindow : pageSize,
          select: {
            id: true,
            type: true,
            status: true,
            category: true,
            amount: true,
            date: true,
            createdAt: true,
            method: true,
            checkNo: true,
            checkStatus: true,
            description: true,
            reversesId: true,
            reversedBy: { select: { id: true } },
            customerId: true,
            customer: { select: { fullName: true } },
          },
        })
      : Promise.resolve([]),
    includeOp
      ? db.sprayingOperation.findMany({
          where: opSearchWhere,
          orderBy: [{ operationDate: "desc" }, { createdAt: "desc" }],
          skip: includeTx ? 0 : (safePage - 1) * pageSize,
          take: includeTx ? fetchWindow : pageSize,
          select: {
            id: true,
            status: true,
            operationDate: true,
            createdAt: true,
            sprayedDecare: true,
            totalAmount: true,
            notes: true,
            customerId: true,
            customer: { select: { fullName: true } },
            field: { select: { name: true, cropType: true } },
            operator: { select: { name: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const mappedTx: ReportsLedgerItemDTO[] = txRows.map((t) => {
    const isReversal = Boolean(t.reversesId);
    const isDraft = t.status === "DRAFT";
    const entryKind: LedgerEntryKind = isDraft
      ? "DRAFT_EXPENSE"
      : t.type === "INCOME"
        ? "INCOME"
        : "EXPENSE";
    const methodBase = PAYMENT_METHOD_LABELS[t.method];
    const checkExtra = t.checkNo
      ? ` · #${t.checkNo}${t.checkStatus ? ` (${CHECK_STATUS_LABELS[t.checkStatus]})` : ""}`
      : "";
    return {
      id: `tx_${t.id}`,
      sourceId: t.id,
      entryKind,
      date: toDateOnlyString(t.date),
      sortTimestamp: t.createdAt.getTime(),
      title: t.category,
      customerId: t.customerId,
      customerName: t.customer?.fullName ?? null,
      description: t.description || "—",
      detailLabel: `${methodBase}${checkExtra}`,
      badgeLabel: isDraft
        ? "Taslak Gider"
        : isReversal
          ? "Ters Kayıt"
          : t.type === "INCOME"
            ? "Gelir / Tahsilat"
            : "Gider",
      amount: toMoney(t.amount.toString()).toFixed(2),
      isReversal,
      isReversed: Boolean(t.reversedBy),
      operationStatus: null,
      pdfHref: t.type === "INCOME" && !isReversal ? `/api/pdf/transactions/${t.id}` : null,
    };
  });

  const mappedOps: ReportsLedgerItemDTO[] = opRows.map((op) => ({
    id: `op_${op.id}`,
    sourceId: op.id,
    entryKind: "OPERATION",
    date: toDateOnlyString(op.operationDate),
    sortTimestamp: op.createdAt.getTime(),
    title: `${op.field.name} (${op.field.cropType}) · ${formatDecareTR(op.sprayedDecare.toFixed(2))} dönüm`,
    customerId: op.customerId,
    customerName: op.customer.fullName,
    description: op.notes || "İlaçlama operasyonu",
    detailLabel: `Operatör: ${op.operator.name}`,
    badgeLabel: OP_STATUS_LABELS[op.status] ?? "Operasyon",
    amount: toMoney(op.totalAmount.toString()).toFixed(2),
    isReversal: false,
    isReversed: false,
    operationStatus: op.status,
    pdfHref: `/api/pdf/operations/${op.id}`,
  }));

  const combined =
    includeTx && includeOp
      ? [...mappedTx, ...mappedOps]
          .sort((a, b) => {
            if (a.date !== b.date) return b.date.localeCompare(a.date);
            return b.sortTimestamp - a.sortTimestamp;
          })
          .slice((safePage - 1) * pageSize, safePage * pageSize)
      : includeTx
        ? mappedTx
        : mappedOps;

  return {
    filter: {
      scope: filter.scope,
      startDate: filter.startDate,
      endDate: filter.endDate,
      kind: filter.kind,
      query: q,
    },
    totals: {
      totalIncome: totalIncomeDec.toFixed(2),
      incomeCount: incPos._count.id,
      totalExpense: totalExpenseDec.toFixed(2),
      expenseCount: expPos._count.id,
      netCash: netCashDec.toFixed(2),
      draftExpenseTotal: toMoney(draftExpAgg._sum.amount?.toString() ?? "0").toFixed(2),
      draftExpenseCount: draftExpAgg._count.id,
      completedOperationTotal: toMoney(compOpAgg._sum.totalAmount?.toString() ?? "0").toFixed(2),
      completedOperationCount: compOpAgg._count.id,
      plannedOperationTotal: toMoney(planOpAgg._sum.totalAmount?.toString() ?? "0").toFixed(2),
      plannedOperationCount: planOpAgg._count.id,
    },
    incomeByCategory,
    expenseByCategory,
    items: combined,
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
  };
}
