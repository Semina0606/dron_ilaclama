import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getIstanbulTodayString, toDateOnlyString } from "@/lib/date";
import type {
  PricingLineItem,
  PricingModelValue,
  PriceSourceValue,
  VatModeValue,
} from "@/lib/pricing";

export type QuoteStatusValue =
  | "DRAFT"
  | "SENT"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED";

export interface QuoteDTO {
  id: string;
  customerId: string | null;
  customerName: string;
  fieldId: string | null;
  fieldName: string | null;
  leadName: string | null;
  leadPhone: string | null;
  pricingModel: PricingModelValue;
  estimatedDecare: string;
  estimatedDurationHours: string;
  estimatedTravelHours: string;
  billableTravel: boolean;
  hourlyRateSnapshot: string;
  decareRateSnapshot: string;
  vatRateSnapshot: string;
  vatModeSnapshot: VatModeValue;
  priceSource: PriceSourceValue;
  extraFee: string;
  extraFeeNote: string;
  discount: string;
  subtotal: string;
  vatAmount: string;
  totalAmount: string;
  lines: PricingLineItem[];
  validUntil: string;
  status: QuoteStatusValue;
  isExpiredByDate: boolean;
  notes: string;
  operationId: string | null;
  createdAt: string;
}

export const QUOTE_INCLUDE = {
  customer: { select: { id: true, fullName: true } },
  field: { select: { id: true, name: true } },
  operation: { select: { id: true } },
} as const;

export type QuoteWithRelations = Prisma.QuoteGetPayload<{
  include: typeof QUOTE_INCLUDE;
}>;

export function serializeQuote(
  row: QuoteWithRelations,
  todayIso: string,
): QuoteDTO {
  const validUntil = toDateOnlyString(row.validUntil);
  const isExpiredByDate =
    (row.status === "DRAFT" || row.status === "SENT") && validUntil < todayIso;

  return {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customer?.fullName ?? row.leadName ?? "Potansiyel Müşteri",
    fieldId: row.fieldId,
    fieldName: row.field?.name ?? null,
    leadName: row.leadName,
    leadPhone: row.leadPhone,
    pricingModel: row.pricingModel,
    estimatedDecare: row.estimatedDecare.toFixed(2),
    estimatedDurationHours: row.estimatedDurationHours.toFixed(2),
    estimatedTravelHours: row.estimatedTravelHours.toFixed(2),
    billableTravel: row.billableTravel,
    hourlyRateSnapshot: row.hourlyRateSnapshot.toFixed(2),
    decareRateSnapshot: row.decareRateSnapshot.toFixed(2),
    vatRateSnapshot: row.vatRateSnapshot.toFixed(2),
    vatModeSnapshot: row.vatModeSnapshot,
    priceSource: row.priceSource as PriceSourceValue,
    extraFee: row.extraFee.toFixed(2),
    extraFeeNote: row.extraFeeNote ?? "",
    discount: row.discount.toFixed(2),
    subtotal: row.subtotal.toFixed(2),
    vatAmount: row.vatAmount.toFixed(2),
    totalAmount: row.totalAmount.toFixed(2),
    lines: Array.isArray(row.lines)
      ? (row.lines as unknown as PricingLineItem[])
      : [],
    validUntil,
    status: row.status,
    isExpiredByDate,
    notes: row.notes ?? "",
    operationId: row.operation?.id ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface QuoteListResult {
  items: QuoteDTO[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listQuotes(params: {
  page?: number;
  pageSize?: number;
  status?: QuoteStatusValue | "ALL";
}): Promise<QuoteListResult> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.min(50, Math.max(1, Math.floor(params.pageSize ?? 20)));
  const todayIso = getIstanbulTodayString();

  const where: Prisma.QuoteWhereInput = { deletedAt: null };
  if (params.status && params.status !== "ALL") {
    where.status = params.status;
  }

  const [total, rows] = await Promise.all([
    db.quote.count({ where }),
    db.quote.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: QUOTE_INCLUDE,
    }),
  ]);

  return {
    items: rows.map((r) => serializeQuote(r, todayIso)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}
