import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { parseDateOnly, toDateOnlyString } from "@/lib/date";
import {
  resolveEffectiveRates,
  type EffectiveRatesResult,
  type VatModeValue,
} from "@/lib/pricing";
import type {
  CreatePriceOverrideInput,
  UpdatePricingSettingsInput,
} from "@/lib/validators/pricing";
import { AppError } from "@/server/action";

const PRICING_SINGLETON_KEY = "default";

export interface PricingSettingsDTO {
  id: string;
  hourlyRate: string;
  decareRate: string;
  vatRate: string;
  vatMode: VatModeValue;
  updatedAt: string;
}

export interface CustomerPriceOverrideDTO {
  id: string;
  customerId: string;
  hourlyRate: string | null;
  decareRate: string | null;
  validFrom: string;
  validTo: string | null;
  note: string;
  createdAt: string;
}

function serializeSettings(row: {
  id: string;
  hourlyRate: Prisma.Decimal;
  decareRate: Prisma.Decimal;
  vatRate: Prisma.Decimal;
  vatMode: VatModeValue;
  updatedAt: Date;
}): PricingSettingsDTO {
  return {
    id: row.id,
    hourlyRate: row.hourlyRate.toFixed(2),
    decareRate: row.decareRate.toFixed(2),
    vatRate: row.vatRate.toFixed(2),
    vatMode: row.vatMode,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeOverride(row: {
  id: string;
  customerId: string;
  hourlyRate: Prisma.Decimal | null;
  decareRate: Prisma.Decimal | null;
  validFrom: Date;
  validTo: Date | null;
  note: string | null;
  createdAt: Date;
}): CustomerPriceOverrideDTO {
  return {
    id: row.id,
    customerId: row.customerId,
    hourlyRate: row.hourlyRate ? row.hourlyRate.toFixed(2) : null,
    decareRate: row.decareRate ? row.decareRate.toFixed(2) : null,
    validFrom: toDateOnlyString(row.validFrom),
    validTo: row.validTo ? toDateOnlyString(row.validTo) : null,
    note: row.note ?? "",
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getOrCreatePricingSettings(): Promise<PricingSettingsDTO> {
  const row = await db.pricingSettings.upsert({
    where: { singletonKey: PRICING_SINGLETON_KEY },
    update: {},
    create: {
      singletonKey: PRICING_SINGLETON_KEY,
      hourlyRate: new Prisma.Decimal("0.00"),
      decareRate: new Prisma.Decimal("0.00"),
      vatRate: new Prisma.Decimal("20.00"),
      vatMode: "EXCLUDED",
    },
  });
  return serializeSettings(row);
}

export async function updatePricingSettingsRecord(
  input: UpdatePricingSettingsInput,
): Promise<{ previous: PricingSettingsDTO; updated: PricingSettingsDTO }> {
  const previous = await getOrCreatePricingSettings();

  const updatedRow = await db.pricingSettings.update({
    where: { singletonKey: PRICING_SINGLETON_KEY },
    data: {
      hourlyRate: new Prisma.Decimal(input.hourlyRate),
      decareRate: new Prisma.Decimal(input.decareRate),
      vatRate: new Prisma.Decimal(input.vatRate),
      vatMode: input.vatMode,
    },
  });

  return {
    previous,
    updated: serializeSettings(updatedRow),
  };
}

export async function listCustomerPriceOverrides(
  customerId: string,
): Promise<CustomerPriceOverrideDTO[]> {
  const rows = await db.customerPriceOverride.findMany({
    where: {
      customerId,
      deletedAt: null,
    },
    orderBy: [{ validFrom: "desc" }, { createdAt: "desc" }],
    take: 50,
  });

  return rows.map(serializeOverride);
}

export async function createCustomerPriceOverrideRecord(
  input: CreatePriceOverrideInput,
): Promise<CustomerPriceOverrideDTO> {
  const customer = await db.customer.findFirst({
    where: { id: input.customerId, deletedAt: null },
    select: { id: true },
  });

  if (!customer) {
    throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  }

  const created = await db.customerPriceOverride.create({
    data: {
      customerId: input.customerId,
      hourlyRate:
        input.hourlyRate !== null ? new Prisma.Decimal(input.hourlyRate) : null,
      decareRate:
        input.decareRate !== null ? new Prisma.Decimal(input.decareRate) : null,
      validFrom: parseDateOnly(input.validFrom),
      validTo: input.validTo ? parseDateOnly(input.validTo) : null,
      note: input.note || null,
    },
  });

  return serializeOverride(created);
}

export async function softDeleteCustomerPriceOverrideRecord(
  id: string,
  customerId: string,
): Promise<CustomerPriceOverrideDTO> {
  const existing = await db.customerPriceOverride.findFirst({
    where: { id, customerId, deletedAt: null },
  });

  if (!existing) {
    throw new AppError("NOT_FOUND", "Özel fiyat kaydı bulunamadı.");
  }

  await db.customerPriceOverride.update({
    where: { id: existing.id },
    data: { deletedAt: new Date() },
  });

  return serializeOverride(existing);
}

export async function resolveEffectiveRatesForCustomer(
  customerId: string | null,
  targetDate: string,
): Promise<EffectiveRatesResult> {
  const settings = await getOrCreatePricingSettings();
  const overrides = customerId ? await listCustomerPriceOverrides(customerId) : [];

  return resolveEffectiveRates(
    {
      hourlyRate: settings.hourlyRate,
      decareRate: settings.decareRate,
      vatRate: settings.vatRate,
      vatMode: settings.vatMode,
    },
    overrides,
    targetDate,
  );
}
