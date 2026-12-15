"use server";

import { revalidatePath } from "next/cache";
import {
  createPriceOverrideSchema,
  deletePriceOverrideSchema,
  updatePricingSettingsSchema,
} from "@/lib/validators/pricing";
import { safeAction, type ActionResult } from "@/server/action";
import {
  createCustomerPriceOverrideRecord,
  softDeleteCustomerPriceOverrideRecord,
  updatePricingSettingsRecord,
  type CustomerPriceOverrideDTO,
  type PricingSettingsDTO,
} from "@/server/services/pricing.service";

const updatePricingSettingsHandler = safeAction({
  schema: updatePricingSettingsSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const { previous, updated } = await updatePricingSettingsRecord(input);

    setAudit({
      action: "PRICING_SETTINGS_UPDATED",
      entity: "PricingSettings",
      entityId: updated.id,
      oldData: {
        hourlyRate: previous.hourlyRate,
        decareRate: previous.decareRate,
        vatRate: previous.vatRate,
        vatMode: previous.vatMode,
      },
      newData: {
        hourlyRate: updated.hourlyRate,
        decareRate: updated.decareRate,
        vatRate: updated.vatRate,
        vatMode: updated.vatMode,
      },
    });

    revalidatePath("/dashboard/settings");
    revalidatePath("/dashboard/operations");

    return updated;
  },
});

export async function updatePricingSettingsAction(
  rawInput: unknown,
): Promise<ActionResult<PricingSettingsDTO>> {
  return updatePricingSettingsHandler(rawInput);
}

const createPriceOverrideHandler = safeAction({
  schema: createPriceOverrideSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const created = await createCustomerPriceOverrideRecord(input);

    setAudit({
      action: "CUSTOMER_PRICE_OVERRIDE_CREATED",
      entity: "CustomerPriceOverride",
      entityId: created.id,
      newData: {
        customerId: created.customerId,
        hourlyRate: created.hourlyRate,
        decareRate: created.decareRate,
        validFrom: created.validFrom,
        validTo: created.validTo,
      },
    });

    revalidatePath(`/dashboard/customers/${input.customerId}`);
    revalidatePath("/dashboard/operations");

    return created;
  },
});

export async function createPriceOverrideAction(
  rawInput: unknown,
): Promise<ActionResult<CustomerPriceOverrideDTO>> {
  return createPriceOverrideHandler(rawInput);
}

const deletePriceOverrideHandler = safeAction({
  schema: deletePriceOverrideSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const removed = await softDeleteCustomerPriceOverrideRecord(
      input.id,
      input.customerId,
    );

    setAudit({
      action: "CUSTOMER_PRICE_OVERRIDE_DELETED",
      entity: "CustomerPriceOverride",
      entityId: removed.id,
      oldData: {
        customerId: removed.customerId,
        hourlyRate: removed.hourlyRate,
        decareRate: removed.decareRate,
        validFrom: removed.validFrom,
        validTo: removed.validTo,
      },
    });

    revalidatePath(`/dashboard/customers/${input.customerId}`);
    revalidatePath("/dashboard/operations");

    return { id: removed.id };
  },
});

export async function deletePriceOverrideAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deletePriceOverrideHandler(rawInput);
}
