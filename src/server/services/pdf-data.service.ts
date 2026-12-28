import Decimal from "decimal.js";
import { db } from "@/lib/db";
import {
  formatDateTR,
  getIstanbulTodayString,
  toDateOnlyString,
} from "@/lib/date";
import { PAYMENT_METHOD_LABELS } from "@/lib/finance-constants";
import { formatPhoneTR } from "@/lib/format";
import { PRICING_MODEL_LABELS } from "@/lib/pricing";
import { AppError } from "@/server/action";
import type { SessionUser } from "@/server/dal/guards";
import {
  getDefaultLogoDataUri,
  type PdfBusinessInfo,
} from "@/server/pdf/pdf-shared";
import type {
  CustomerStatementPdfModel,
  OperationReceiptPdfModel,
  PaymentReceiptPdfModel,
  QuotePdfModel,
} from "@/server/pdf/pdf-documents";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";

const OP_STATUS_LABELS: Record<string, string> = {
  PLANNED: "Planlandı",
  IN_PROGRESS: "Devam Ediyor",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal Edildi",
};

const QUOTE_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Taslak",
  SENT: "Gönderildi",
  ACCEPTED: "Kabul Edildi",
  REJECTED: "Reddedildi",
  EXPIRED: "Süresi Doldu",
};

const DUE_TYPE_LABELS: Record<string, string> = {
  FIXED: "Sabit Vade",
  AT_HARVEST: "Hasatta",
  ON_DELIVERY: "İş Tesliminde",
};

export async function resolvePdfActorScope(
  actor: SessionUser,
): Promise<{ isAdmin: true; customerId: null } | { isAdmin: false; customerId: string }> {
  if (actor.role === "ADMIN") {
    return { isAdmin: true, customerId: null };
  }
  if (actor.role === "CUSTOMER") {
    const customer = await db.customer.findFirst({
      where: { userId: actor.id, deletedAt: null },
      select: { id: true },
    });
    if (!customer) {
      throw new AppError("FORBIDDEN", "Müşteri kaydınız bulunamadı.");
    }
    return { isAdmin: false, customerId: customer.id };
  }
  throw new AppError("FORBIDDEN", "Bu belgeyi görüntüleme yetkiniz yok.");
}

export function assertCustomerOwnership(
  scope: { isAdmin: boolean; customerId: string | null },
  targetCustomerId: string | null,
): void {
  if (scope.isAdmin) return;
  if (!targetCustomerId || scope.customerId !== targetCustomerId) {
    throw new AppError("FORBIDDEN", "Yalnızca kendi belgelerinizi indirebilirsiniz.");
  }
}

async function getPdfBusinessInfo(): Promise<PdfBusinessInfo> {
  const profile = await getOrCreateBusinessProfile();
  return {
    companyName: profile.companyName || "DROTAR Dron İlaçlama",
    phone: profile.phone ? formatPhoneTR(profile.phone) : "",
    address: profile.address,
    iban: profile.iban,
    logoDataUri: getDefaultLogoDataUri(),
  };
}

function nowIstanbulLabel(): string {
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export async function getOperationReceiptPdfData(
  operationId: string,
  actor: SessionUser,
): Promise<OperationReceiptPdfModel> {
  const scope = await resolvePdfActorScope(actor);
  const [business, op] = await Promise.all([
    getPdfBusinessInfo(),
    db.sprayingOperation.findFirst({
      where: { id: operationId, deletedAt: null },
      include: {
        customer: { select: { id: true, fullName: true, phone: true, region: true } },
        field: { select: { name: true, cropType: true } },
        operator: { select: { name: true } },
        drone: { select: { name: true } },
      },
    }),
  ]);

  if (!op) throw new AppError("NOT_FOUND", "Operasyon kaydı bulunamadı.");
  assertCustomerOwnership(scope, op.customerId);

  const dueBase = DUE_TYPE_LABELS[op.dueType] ?? op.dueType;
  const dueLabel = op.paymentDueDate
    ? `${dueBase} (${formatDateTR(toDateOnlyString(op.paymentDueDate))})`
    : dueBase;

  return {
    business,
    generatedAt: nowIstanbulLabel(),
    id: op.id,
    operationDate: toDateOnlyString(op.operationDate),
    statusLabel: OP_STATUS_LABELS[op.status] ?? op.status,
    customerName: op.customer.fullName,
    customerPhone: formatPhoneTR(op.customer.phone),
    customerRegion: op.customer.region,
    fieldName: op.field.name,
    cropType: op.field.cropType,
    operatorName: op.operator.name,
    droneName: op.drone?.name ?? null,
    pricingModelLabel: PRICING_MODEL_LABELS[op.pricingModel] ?? op.pricingModel,
    sprayedDecare: op.sprayedDecare.toFixed(2),
    durationHours: op.durationHours.toFixed(2),
    travelHours: op.travelHours ? op.travelHours.toFixed(2) : null,
    decareRate: op.decareRateSnapshot.toFixed(2),
    hourlyRate: op.hourlyRateSnapshot.toFixed(2),
    extraFee: op.extraFee.toFixed(2),
    extraFeeNote: op.extraFeeNote ?? "",
    discount: op.discount.toFixed(2),
    subtotal: op.subtotal.toFixed(2),
    vatRate: op.vatRateSnapshot.toFixed(0),
    vatAmount: op.vatAmount.toFixed(2),
    totalAmount: op.totalAmount.toFixed(2),
    dueLabel,
    notes: op.notes ?? "",
  };
}

export async function getPaymentReceiptPdfData(
  transactionId: string,
  actor: SessionUser,
): Promise<PaymentReceiptPdfModel> {
  const scope = await resolvePdfActorScope(actor);
  const [business, tx] = await Promise.all([
    getPdfBusinessInfo(),
    db.transaction.findFirst({
      where: { id: transactionId, deletedAt: null, type: "INCOME" },
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        allocations: {
          where: { reversedAt: null },
          include: {
            receivable: {
              include: {
                operation: {
                  select: {
                    operationDate: true,
                    field: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  if (!tx) throw new AppError("NOT_FOUND", "Tahsilat kaydı bulunamadı.");
  assertCustomerOwnership(scope, tx.customerId);

  const allocatedSum = tx.allocations.reduce(
    (acc, a) => acc.plus(new Decimal(a.amount.toString())),
    new Decimal(0),
  );
  const unallocated = new Decimal(tx.amount.toString()).minus(allocatedSum);

  return {
    business,
    generatedAt: nowIstanbulLabel(),
    id: tx.id,
    date: toDateOnlyString(tx.date),
    customerName: tx.customer?.fullName ?? "Genel Gelir",
    customerPhone: tx.customer?.phone ? formatPhoneTR(tx.customer.phone) : "",
    methodLabel: PAYMENT_METHOD_LABELS[tx.method] ?? tx.method,
    amount: tx.amount.toFixed(2),
    description: tx.description,
    checkNo: tx.checkNo,
    checkDueDate: tx.checkDueDate ? toDateOnlyString(tx.checkDueDate) : null,
    allocations: tx.allocations.map((a) => ({
      operationDate: toDateOnlyString(
        a.receivable.operation?.operationDate ?? a.receivable.createdAt,
      ),
      fieldName:
        a.receivable.operation?.field.name ??
        (a.receivable.description || "Manuel Alacak"),
      allocatedAmount: a.amount.toFixed(2),
    })),
    unallocatedAmount: unallocated.isPositive() ? unallocated.toFixed(2) : "0.00",
  };
}

export async function getQuotePdfData(
  quoteId: string,
  actor: SessionUser,
): Promise<QuotePdfModel> {
  const scope = await resolvePdfActorScope(actor);
  const [business, quote] = await Promise.all([
    getPdfBusinessInfo(),
    db.quote.findFirst({
      where: { id: quoteId, deletedAt: null },
      include: {
        customer: { select: { id: true, fullName: true, phone: true } },
        field: { select: { name: true } },
      },
    }),
  ]);

  if (!quote) throw new AppError("NOT_FOUND", "Teklif kaydı bulunamadı.");
  assertCustomerOwnership(scope, quote.customerId);

  return {
    business,
    generatedAt: nowIstanbulLabel(),
    id: quote.id,
    createdDate: toDateOnlyString(quote.createdAt),
    validUntil: toDateOnlyString(quote.validUntil),
    statusLabel: QUOTE_STATUS_LABELS[quote.status] ?? quote.status,
    recipientName: quote.customer?.fullName ?? quote.leadName ?? "Müşteri Adayı",
    recipientPhone: formatPhoneTR(quote.customer?.phone ?? quote.leadPhone ?? ""),
    fieldName: quote.field?.name ?? null,
    pricingModelLabel:
      PRICING_MODEL_LABELS[quote.pricingModel] ?? quote.pricingModel,
    estimatedDecare: quote.estimatedDecare.toFixed(2),
    estimatedDurationHours: quote.estimatedDurationHours.toFixed(2),
    decareRate: quote.decareRateSnapshot.toFixed(2),
    hourlyRate: quote.hourlyRateSnapshot.toFixed(2),
    extraFee: quote.extraFee.toFixed(2),
    extraFeeNote: quote.extraFeeNote ?? "",
    discount: quote.discount.toFixed(2),
    subtotal: quote.subtotal.toFixed(2),
    vatRate: quote.vatRateSnapshot.toFixed(0),
    vatAmount: quote.vatAmount.toFixed(2),
    totalAmount: quote.totalAmount.toFixed(2),
    notes: quote.notes ?? "",
  };
}

export async function getCustomerStatementPdfData(
  customerId: string,
  actor: SessionUser,
): Promise<CustomerStatementPdfModel> {
  const scope = await resolvePdfActorScope(actor);
  assertCustomerOwnership(scope, customerId);

  const [business, customer, receivables, payments] = await Promise.all([
    getPdfBusinessInfo(),
    db.customer.findFirst({
      where: { id: customerId, deletedAt: null },
      select: { id: true, fullName: true, phone: true, region: true },
    }),
    db.receivable.findMany({
      where: { customerId, deletedAt: null },
      orderBy: { createdAt: "asc" },
      take: 250,
      include: {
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
        reversesId: null,
        reversedBy: null,
      },
      orderBy: { date: "asc" },
      take: 250,
      select: {
        date: true,
        amount: true,
        method: true,
        description: true,
      },
    }),
  ]);

  if (!customer) throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");

  let totalRec = new Decimal(0);
  let totalPaid = new Decimal(0);

  const entries: CustomerStatementPdfModel["entries"] = [];

  for (const r of receivables) {
    const amt = new Decimal(r.totalAmount.toString());
    totalRec = totalRec.plus(amt);
    entries.push({
      date: toDateOnlyString(r.operation?.operationDate ?? r.createdAt),
      kind: "BORÇ",
      description: r.operation
        ? `İlaçlama — ${r.operation.field.name} (${r.operation.sprayedDecare.toFixed(2)} dönüm)`
        : r.description || "Manuel Alacak",
      debit: amt.toFixed(2),
      credit: null,
    });
  }

  for (const p of payments) {
    const amt = new Decimal(p.amount.toString());
    totalPaid = totalPaid.plus(amt);
    entries.push({
      date: toDateOnlyString(p.date),
      kind: "ÖDEME",
      description: `${PAYMENT_METHOD_LABELS[p.method] ?? p.method}${p.description ? ` · ${p.description}` : ""}`,
      debit: null,
      credit: amt.toFixed(2),
    });
  }

  entries.sort((a, b) => a.date.localeCompare(b.date));

  return {
    business,
    generatedAt: nowIstanbulLabel(),
    customerId: customer.id,
    customerName: customer.fullName,
    customerPhone: formatPhoneTR(customer.phone),
    customerRegion: customer.region,
    dateLabel: formatDateTR(getIstanbulTodayString()),
    totalReceivables: totalRec.toFixed(2),
    totalPaid: totalPaid.toFixed(2),
    netBalance: totalRec.minus(totalPaid).toFixed(2),
    entries,
  };
}
