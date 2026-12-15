"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { maskPhoneTR } from "@/lib/format";
import { updateBusinessProfileSchema } from "@/lib/validators/business-profile";
import { AppError, safeAction, type ActionResult } from "@/server/action";
import { AuthError, requireRole } from "@/server/dal/guards";
import {
  updateBusinessProfileRecord,
  uploadBusinessLogo,
} from "@/server/services/business-profile.service";

const updateBusinessProfileHandler = safeAction({
  schema: updateBusinessProfileSchema,
  roles: ["ADMIN"],
  handler: async ({ input, setAudit }) => {
    const { previous, updated } = await updateBusinessProfileRecord(input);

    setAudit({
      action: "BUSINESS_PROFILE_UPDATED",
      entity: "BusinessProfile",
      entityId: updated.id,
      oldData: {
        companyName: previous.companyName,
        phone: previous.phone ? maskPhoneTR(previous.phone) : "",
        hasAddress: Boolean(previous.address),
        hasIban: Boolean(previous.iban),
        smsSignature: previous.smsSignature,
      },
      newData: {
        companyName: updated.companyName,
        phone: updated.phone ? maskPhoneTR(updated.phone) : "",
        hasAddress: Boolean(updated.address),
        hasIban: Boolean(updated.iban),
        smsSignature: updated.smsSignature,
      },
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/settings");

    return {
      companyName: updated.companyName,
      phone: updated.phone,
      address: updated.address,
      iban: updated.iban,
      smsSignature: updated.smsSignature,
    };
  },
});

export async function updateBusinessProfileAction(
  rawInput: unknown,
): Promise<
  ActionResult<{
    companyName: string;
    phone: string;
    address: string;
    iban: string;
    smsSignature: string;
  }>
> {
  return updateBusinessProfileHandler(rawInput);
}

const MAX_LOGO_BYTES = 5 * 1024 * 1024;

const uploadLogoSchema = z.object({
  bytes: z
    .instanceof(Buffer)
    .refine((buf) => buf.byteLength > 0, "Logo dosyası boş olamaz.")
    .refine(
      (buf) => buf.byteLength <= MAX_LOGO_BYTES,
      "Logo dosyası en fazla 5 MB olabilir.",
    ),
});

const uploadLogoHandler = safeAction({
  schema: uploadLogoSchema,
  roles: ["ADMIN"],
  handler: async ({ input, user, setAudit }) => {
    if (!user) {
      throw new AppError("UNAUTHENTICATED", "Oturum gerekli.");
    }

    const result = await uploadBusinessLogo({
      buffer: input.bytes,
      actor: user,
    });

    setAudit({
      action: "BUSINESS_LOGO_UPDATED",
      entity: "BusinessProfile",
      entityId: result.profileId,
      oldData: { logoFileId: result.previousLogoFileId },
      newData: { logoFileId: result.logoFileId },
    });

    revalidatePath("/dashboard/settings");

    return {
      logoFileId: result.logoFileId,
      logoUrl: result.logoUrl,
    };
  },
});

export async function uploadBusinessLogoAction(
  formData: FormData,
): Promise<ActionResult<{ logoFileId: string; logoUrl: string | null }>> {
  try {
    await requireRole(["ADMIN"]);
  } catch (err) {
    if (err instanceof AuthError) {
      return { ok: false, error: { code: err.code, message: err.message } };
    }
    return {
      ok: false,
      error: { code: "UNAUTHENTICATED", message: "Oturum açmanız gerekiyor." },
    };
  }
  const file = formData.get("logo");
  if (!(file instanceof File)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Lütfen yüklemek için bir logo görseli seçin.",
      },
    };
  }

  if (file.size > MAX_LOGO_BYTES) {
    return {
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Logo dosyası en fazla 5 MB olabilir.",
      },
    };
  }

  const arrayBuffer = await file.arrayBuffer();
  return uploadLogoHandler({ bytes: Buffer.from(arrayBuffer) });
}
