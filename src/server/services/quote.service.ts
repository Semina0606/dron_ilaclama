import Decimal from "decimal.js";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getIstanbulTodayString, parseDateOnly } from "@/lib/date";
import { calculateOperationPrice, PricingError } from "@/lib/pricing";
import type {
  ConvertQuoteToOperationInput,
  CreateQuoteInput,
} from "@/lib/validators/quote";
import { AppError } from "@/server/action";
import { resolveEffectiveRatesForCustomer } from "@/server/services/pricing.service";
import {
  QUOTE_INCLUDE,
  serializeQuote,
  type QuoteDTO,
  type QuoteStatusValue,
} from "@/server/services/quote-query.service";

export {
  listQuotes,
  type QuoteDTO,
  type QuoteListResult,
  type QuoteStatusValue,
} from "@/server/services/quote-query.service";

function computeQuoteOrThrow(
  params: Parameters<typeof calculateOperationPrice>[0],
) {
  try {
    return calculateOperationPrice(params);
  } catch (err) {
    if (err instanceof PricingError) {
      throw new AppError("VALIDATION", err.message);
    }
    throw err;
  }
}

export async function createQuoteRecord(
  input: CreateQuoteInput,
  actorId: string,
): Promise<QuoteDTO> {
  const todayIso = getIstanbulTodayString();

  if (input.customerId) {
    const customer = await db.customer.findFirst({
      where: { id: input.customerId, deletedAt: null },
      select: { id: true },
    });
    if (!customer) throw new AppError("NOT_FOUND", "Seçilen müşteri bulunamadı.");
    if (input.fieldId) {
      const field = await db.field.findFirst({
        where: {
          id: input.fieldId,
          customerId: input.customerId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!field) {
        throw new AppError("VALIDATION", "Seçilen tarla bu müşteriye ait değil.");
      }
    }
  }

  const rates = await resolveEffectiveRatesForCustomer(input.customerId, todayIso);
  const calc = computeQuoteOrThrow({
    pricingModel: input.pricingModel,
    sprayedDecare: input.estimatedDecare,
    durationHours: input.estimatedDurationHours,
    travelHours: input.estimatedTravelHours,
    billableTravel: input.billableTravel,
    hourlyRate: rates.hourlyRate,
    decareRate: rates.decareRate,
    vatRate: rates.vatRate,
    vatMode: rates.vatMode,
    extraFee: input.extraFee,
    discount: input.discount,
  });

  const created = await db.quote.create({
    data: {
      customerId: input.customerId,
      fieldId: input.customerId ? input.fieldId : null,
      leadName: input.customerId ? null : input.leadName || null,
      leadPhone: input.customerId ? null : input.leadPhone,
      pricingModel: input.pricingModel,
      estimatedDecare: new Prisma.Decimal(input.estimatedDecare),
      estimatedDurationHours: new Prisma.Decimal(input.estimatedDurationHours),
      estimatedTravelHours: new Prisma.Decimal(input.estimatedTravelHours ?? "0.00"),
      billableTravel: input.billableTravel,
      hourlyRateSnapshot: new Prisma.Decimal(calc.hourlyRate),
      decareRateSnapshot: new Prisma.Decimal(calc.decareRate),
      vatRateSnapshot: new Prisma.Decimal(calc.vatRate),
      vatModeSnapshot: calc.vatMode,
      priceSource: rates.priceSource,
      extraFee: new Prisma.Decimal(calc.extraFee),
      extraFeeNote: input.extraFeeNote || null,
      discount: new Prisma.Decimal(calc.discount),
      subtotal: new Prisma.Decimal(calc.subtotal),
      vatAmount: new Prisma.Decimal(calc.vatAmount),
      totalAmount: new Prisma.Decimal(calc.totalAmount),
      lines: calc.lines as unknown as Prisma.InputJsonValue,
      validUntil: parseDateOnly(input.validUntil),
      status: "DRAFT",
      notes: input.notes || null,
      createdById: actorId,
    },
    include: QUOTE_INCLUDE,
  });

  return serializeQuote(created, todayIso);
}

export async function updateQuoteStatusRecord(
  id: string,
  status: QuoteStatusValue,
): Promise<{
  id: string;
  previousStatus: QuoteStatusValue;
  status: QuoteStatusValue;
}> {
  const existing = await db.quote.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, status: true, operation: { select: { id: true } } },
  });
  if (!existing) throw new AppError("NOT_FOUND", "Teklif kaydı bulunamadı.");
  if (existing.operation && status !== "ACCEPTED") {
    throw new AppError(
      "CONFLICT",
      "Operasyona dönüştürülmüş teklifin durumu değiştirilemez.",
    );
  }

  await db.quote.update({ where: { id: existing.id }, data: { status } });
  return { id: existing.id, previousStatus: existing.status, status };
}

export async function convertQuoteToOperationRecord(
  input: ConvertQuoteToOperationInput,
): Promise<{
  operationId: string;
  appointmentId: string | null;
  totalAmount: string;
}> {
  const [quote, customer, field, operator] = await Promise.all([
    db.quote.findFirst({
      where: { id: input.quoteId, deletedAt: null },
      include: { operation: { select: { id: true } } },
    }),
    db.customer.findFirst({
      where: { id: input.customerId, deletedAt: null },
      select: { id: true },
    }),
    db.field.findFirst({
      where: { id: input.fieldId, customerId: input.customerId, deletedAt: null },
      select: { id: true, areaDecare: true },
    }),
    db.user.findFirst({
      where: {
        id: input.operatorId,
        isActive: true,
        role: { in: ["ADMIN", "OPERATOR"] },
      },
      select: { id: true },
    }),
  ]);

  if (!quote) throw new AppError("NOT_FOUND", "Teklif kaydı bulunamadı.");
  if (quote.operation) {
    throw new AppError("CONFLICT", "Bu teklif zaten bir operasyona dönüştürülmüş.");
  }
  if (quote.status === "REJECTED" || quote.status === "EXPIRED") {
    throw new AppError(
      "CONFLICT",
      "Reddedilen veya süresi dolan teklifler operasyona dönüştürülemez.",
    );
  }
  if (!customer) throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  if (!field) {
    throw new AppError("VALIDATION", "Seçilen tarla bu müşteriye ait değil.");
  }
  if (!operator) {
    throw new AppError("VALIDATION", "Seçilen operatör aktif değil veya bulunamadı.");
  }

  const sprayedDecareStr = new Decimal(quote.estimatedDecare.toFixed(2)).gt(0)
    ? quote.estimatedDecare.toFixed(2)
    : field.areaDecare.toFixed(2);
  const durationHoursStr = new Decimal(
    quote.estimatedDurationHours.toFixed(2),
  ).gt(0)
    ? quote.estimatedDurationHours.toFixed(2)
    : "1.00";
  const travelHoursStr = new Decimal(quote.estimatedTravelHours.toFixed(2)).gt(0)
    ? quote.estimatedTravelHours.toFixed(2)
    : null;

  // Teklif snapshot fiyatlariyla yeniden hesapla -> teklif ile birebir tutar esitligi
  const calc = computeQuoteOrThrow({
    pricingModel: quote.pricingModel,
    sprayedDecare: sprayedDecareStr,
    durationHours: durationHoursStr,
    travelHours: travelHoursStr,
    billableTravel: quote.billableTravel,
    hourlyRate: quote.hourlyRateSnapshot.toFixed(2),
    decareRate: quote.decareRateSnapshot.toFixed(2),
    vatRate: quote.vatRateSnapshot.toFixed(2),
    vatMode: quote.vatModeSnapshot,
    extraFee: quote.extraFee.toFixed(2),
    discount: quote.discount.toFixed(2),
  });

  return db.$transaction(async (tx) => {
    let createdAppointmentId: string | null = null;

    if (input.createAppointment) {
      const appt = await tx.appointment.create({
        data: {
          customerId: input.customerId,
          fieldId: input.fieldId,
          date: parseDateOnly(input.operationDate),
          timeSlot: input.timeSlot,
          estimatedDecare: new Prisma.Decimal(sprayedDecareStr),
          serviceType: "Dron İlaçlama (Tekliften)",
          status: "APPROVED",
          source: "ADMIN",
          preferredNote: input.notes || quote.notes || null,
        },
        select: { id: true },
      });
      createdAppointmentId = appt.id;
    }

    await tx.quote.update({
      where: { id: quote.id },
      data: {
        status: "ACCEPTED",
        customerId: input.customerId,
        fieldId: input.fieldId,
      },
    });

    const op = await tx.sprayingOperation.create({
      data: {
        customerId: input.customerId,
        fieldId: input.fieldId,
        appointmentId: createdAppointmentId,
        quoteId: quote.id,
        operatorId: input.operatorId,
        operationDate: parseDateOnly(input.operationDate),
        durationHours: new Prisma.Decimal(durationHoursStr),
        travelHours: travelHoursStr ? new Prisma.Decimal(travelHoursStr) : null,
        billableTravel: quote.billableTravel,
        sprayedDecare: new Prisma.Decimal(sprayedDecareStr),
        pricingModel: quote.pricingModel,
        hourlyRateSnapshot: new Prisma.Decimal(calc.hourlyRate),
        decareRateSnapshot: new Prisma.Decimal(calc.decareRate),
        vatRateSnapshot: new Prisma.Decimal(calc.vatRate),
        vatModeSnapshot: calc.vatMode,
        priceSource: "QUOTE_SNAPSHOT",
        extraFee: new Prisma.Decimal(calc.extraFee),
        extraFeeNote: quote.extraFeeNote,
        discount: new Prisma.Decimal(calc.discount),
        subtotal: new Prisma.Decimal(calc.subtotal),
        vatAmount: new Prisma.Decimal(calc.vatAmount),
        totalAmount: new Prisma.Decimal(calc.totalAmount),
        dueType: input.dueType,
        paymentDueDate: input.paymentDueDate
          ? parseDateOnly(input.paymentDueDate)
          : null,
        chemicalSuppliedBy: input.chemicalSuppliedBy,
        status: "PLANNED",
        notes: input.notes || quote.notes || null,
      },
      select: { id: true, totalAmount: true },
    });

    return {
      operationId: op.id,
      appointmentId: createdAppointmentId,
      totalAmount: op.totalAmount.toFixed(2),
    };
  });
}
