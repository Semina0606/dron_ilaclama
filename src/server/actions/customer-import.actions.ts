"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  customerTagSchema,
  trPhoneSchema,
} from "@/lib/validators/customer";
import { safeAction, type ActionResult } from "@/server/action";
import { AuthError, requireRole } from "@/server/dal/guards";
import {
  commitCustomerImport,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  previewCustomerImport,
  type CustomerImportPreview,
} from "@/server/services/customer-import.service";

const previewImportSchema = z.object({
  fileName: z.string().trim().min(1, "Dosya adı eksik."),
  bytes: z
    .instanceof(Buffer)
    .refine((buf) => buf.byteLength > 0, "Dosya boş olamaz.")
    .refine(
      (buf) => buf.byteLength <= MAX_IMPORT_BYTES,
      "Dosya boyutu en fazla 5 MB olabilir.",
    ),
});

const previewImportHandler = safeAction({
  schema: previewImportSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input }): Promise<CustomerImportPreview> => {
    return previewCustomerImport({
      buffer: input.bytes,
      fileName: input.fileName,
    });
  },
});

export async function previewCustomerImportAction(
  formData: FormData,
): Promise<ActionResult<CustomerImportPreview>> {
  try {
    await requireRole(["ADMIN", "OPERATOR"]);
  } catch (err) {
    if (err instanceof AuthError) {
      return { ok: false, error: { code: err.code, message: err.message } };
    }
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Oturum açmanız gerekiyor." },
    };
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Lütfen bir Excel (.xlsx) veya CSV (.csv) dosyası seçin.",
      },
    };
  }
  if (file.size > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Dosya boyutu en fazla 5 MB olabilir.",
      },
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  return previewImportHandler({
    fileName: file.name,
    bytes: Buffer.from(arrayBuffer),
  });
}

const commitImportSchema = z.object({
  rows: z
    .array(
      z.object({
        rowNumber: z.number().int().min(2),
        fullName: z.string().trim().min(2).max(120),
        phone: trPhoneSchema,
        email: z.string().email().nullable(),
        region: z.string().trim().min(2).max(120),
        tags: z.array(customerTagSchema).max(3),
        notes: z.string().max(1000),
        reminderOptOut: z.boolean(),
      }),
    )
    .min(1, "Aktarılacak geçerli satır yok.")
    .max(MAX_IMPORT_ROWS, `En fazla ${MAX_IMPORT_ROWS} satır aktarılabilir.`),
});

const commitImportHandler = safeAction({
  schema: commitImportSchema,
  roles: ["ADMIN", "OPERATOR"],
  handler: async ({ input, setAudit }) => {
    const result = await commitCustomerImport(input.rows);
    setAudit({
      action: "CUSTOMER_BULK_IMPORTED",
      entity: "Customer",
      entityId: "bulk-import",
      newData: { importedCount: result.importedCount },
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/customers");
    return result;
  },
});

export async function commitCustomerImportAction(
  rawInput: unknown,
): Promise<ActionResult<{ importedCount: number }>> {
  return commitImportHandler(rawInput);
}
