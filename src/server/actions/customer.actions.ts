"use server";

import { revalidatePath } from "next/cache";
import { maskPhoneTR } from "@/lib/format";
import {
  anonymizeCustomerSchema,
  createCustomerSchema,
  createFieldSchema,
  deleteCustomerSchema,
  deleteFieldSchema,
  updateCustomerSchema,
  updateFieldSchema,
} from "@/lib/validators/customer";
import { safeAction, type ActionResult } from "@/server/action";
import { getEffectiveOrganizationId } from "@/server/dal/guards";
import {
  createCustomerRecord,
  createFieldRecord,
  softDeleteCustomerRecord,
  softDeleteFieldRecord,
  updateCustomerRecord,
  updateFieldRecord,
} from "@/server/services/customer.service";
import { anonymizeCustomerRecord } from "@/server/services/kvkk.service";

const createCustomerHandler = safeAction({
  schema: createCustomerSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    const organizationId = getEffectiveOrganizationId(user);
    const created = await createCustomerRecord(input, organizationId);
    setAudit({
      action: "CUSTOMER_CREATED",
      entity: "Customer",
      entityId: created.id,
      newData: {
        fullName: created.fullName,
        phone: maskPhoneTR(created.phone),
        region: created.region,
        tags: created.tags,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/customers");
    return { id: created.id };
  },
});

export async function createCustomerAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return createCustomerHandler(rawInput);
}

const updateCustomerHandler = safeAction({
  schema: updateCustomerSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const { previous, updated } = await updateCustomerRecord(input);
    setAudit({
      action: "CUSTOMER_UPDATED",
      entity: "Customer",
      entityId: updated.id,
      oldData: {
        fullName: previous.fullName,
        phone: maskPhoneTR(previous.phone),
        region: previous.region,
        tags: previous.tags,
      },
      newData: {
        fullName: updated.fullName,
        phone: maskPhoneTR(updated.phone),
        region: updated.region,
        tags: updated.tags,
      },
    });
    revalidatePath("/dashboard/customers");
    revalidatePath(`/dashboard/customers/${updated.id}`);
    return { id: updated.id };
  },
});

export async function updateCustomerAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateCustomerHandler(rawInput);
}

const deleteCustomerHandler = safeAction({
  schema: deleteCustomerSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const deleted = await softDeleteCustomerRecord(input.id);
    setAudit({
      action: "CUSTOMER_SOFT_DELETED",
      entity: "Customer",
      entityId: deleted.id,
      oldData: { fullName: deleted.fullName, region: deleted.region },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/customers");
    return { id: deleted.id };
  },
});

export async function deleteCustomerAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteCustomerHandler(rawInput);
}

const createFieldHandler = safeAction({
  schema: createFieldSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, user, setAudit }) => {
    const created = await createFieldRecord(
      input,
      getEffectiveOrganizationId(user),
    );
    setAudit({
      action: "FIELD_CREATED",
      entity: "Field",
      entityId: created.id,
      newData: {
        customerId: created.customerId,
        name: created.name,
        areaDecare: created.areaDecare.toString(),
      },
    });
    revalidatePath("/dashboard/customers");
    revalidatePath("/dashboard/operations");
    revalidatePath(`/dashboard/customers/${created.customerId}`);
    return {
      id: created.id,
      name: created.name,
      areaDecare: created.areaDecare.toFixed(2),
      cropType: created.cropType,
    };
  },
});

export async function createFieldAction(
  rawInput: unknown,
): Promise<
  ActionResult<{
    id: string;
    name: string;
    areaDecare: string;
    cropType: string;
  }>
> {
  return createFieldHandler(rawInput);
}

const updateFieldHandler = safeAction({
  schema: updateFieldSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const { previous, updated } = await updateFieldRecord(input);
    setAudit({
      action: "FIELD_UPDATED",
      entity: "Field",
      entityId: updated.id,
      oldData: {
        name: previous.name,
        areaDecare: previous.areaDecare.toString(),
        cropType: previous.cropType,
      },
      newData: {
        name: updated.name,
        areaDecare: updated.areaDecare.toString(),
        cropType: updated.cropType,
      },
    });
    revalidatePath("/dashboard/customers");
    revalidatePath(`/dashboard/customers/${input.customerId}`);
    return { id: updated.id };
  },
});

export async function updateFieldAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return updateFieldHandler(rawInput);
}

const deleteFieldHandler = safeAction({
  schema: deleteFieldSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const deleted = await softDeleteFieldRecord(input.id, input.customerId);
    setAudit({
      action: "FIELD_SOFT_DELETED",
      entity: "Field",
      entityId: deleted.id,
      oldData: { name: deleted.name, customerId: input.customerId },
    });
    revalidatePath("/dashboard/customers");
    revalidatePath(`/dashboard/customers/${input.customerId}`);
    return { id: deleted.id };
  },
});

export async function deleteFieldAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return deleteFieldHandler(rawInput);
}

const anonymizeCustomerHandler = safeAction({
  schema: anonymizeCustomerSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const result = await anonymizeCustomerRecord(input.id);
    setAudit({
      action: "CUSTOMER_KVKK_ANONYMIZED",
      entity: "Customer",
      entityId: result.id,
      oldData: {
        fullName: result.previousName,
        hadPortalUser: result.hadPortalUser,
      },
      newData: {
        reason: input.reason,
        financialRecordsRetained: true,
      },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/customers");
    revalidatePath(`/dashboard/customers/${result.id}`);
    return { id: result.id };
  },
});

export async function anonymizeCustomerAction(
  rawInput: unknown,
): Promise<ActionResult<{ id: string }>> {
  return anonymizeCustomerHandler(rawInput);
}
