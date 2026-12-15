import type { BusinessProfile } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { UpdateBusinessProfileInput } from "@/lib/validators/business-profile";
import { AppError } from "@/server/action";
import type { SessionUser } from "@/server/dal/guards";
import {
  getSignedFileUrl,
  uploadPrivateFile,
} from "@/server/services/storage.service";

const SINGLETON_KEY = "default";

export interface SetupWizardStep {
  id: "business-info" | "pricing-vat" | "first-customer" | "sms-reminder";
  title: string;
  description: string;
  href: string;
  completed: boolean;
}

export interface BusinessProfileDTO {
  id: string;
  companyName: string;
  phone: string;
  address: string;
  iban: string;
  smsSignature: string;
  logoFileId: string | null;
  logoUrl: string | null;
  dailyCapacity: number;
  slotCapacity: number;
  cancelCutoffHours: number;
  closedDays: number[];
}

export function deriveSetupWizardSteps(
  profile: Pick<BusinessProfile, "companyName" | "phone" | "smsSignature">,
  counts: { customerCount: number; hasPricingConfig: boolean } = {
    customerCount: 0,
    hasPricingConfig: false,
  },
): SetupWizardStep[] {
  return [
    {
      id: "business-info",
      title: "İşletme bilgileri",
      description: "Unvan, telefon ve IBAN bilgilerini tamamlayın.",
      href: "/dashboard/settings",
      completed:
        profile.companyName.trim().length >= 2 &&
        profile.phone.trim().length > 0,
    },
    {
      id: "pricing-vat",
      title: "Fiyatlar ve KDV",
      description: "Dönüm birim fiyatlarını ve KDV oranını tanımlayın.",
      href: "/dashboard/operations",
      completed: counts.hasPricingConfig,
    },
    {
      id: "first-customer",
      title: "İlk müşteriyi ekle",
      description: "İlk müşteri ve tarla kaydınızı oluşturun.",
      href: "/dashboard/customers",
      completed: counts.customerCount > 0,
    },
    {
      id: "sms-reminder",
      title: "SMS hatırlatmayı aç",
      description: "Ödeme ve randevu SMS imzanızı belirleyin.",
      href: "/dashboard/settings",
      completed: profile.smsSignature.trim().length >= 2,
    },
  ];
}

export async function getOrCreateBusinessProfile(): Promise<BusinessProfile> {
  const existing = await db.businessProfile.findUnique({
    where: { singletonKey: SINGLETON_KEY },
  });
  if (existing) {
    return existing;
  }

  return db.businessProfile.create({
    data: {
      singletonKey: SINGLETON_KEY,
    },
  });
}

export async function getBusinessProfileForUser(
  actor: SessionUser,
): Promise<BusinessProfileDTO> {
  const profile = await getOrCreateBusinessProfile();

  let logoUrl: string | null = null;
  if (profile.logoFileId) {
    try {
      const signed = await getSignedFileUrl({
        fileId: profile.logoFileId,
        actor,
        expiresInSec: 300,
      });
      logoUrl = signed.url;
    } catch {
      logoUrl = null;
    }
  }

  return {
    id: profile.id,
    companyName: profile.companyName,
    phone: profile.phone,
    address: profile.address,
    iban: profile.iban,
    smsSignature: profile.smsSignature,
    logoFileId: profile.logoFileId,
    logoUrl,
    dailyCapacity: profile.dailyCapacity,
    slotCapacity: profile.slotCapacity,
    cancelCutoffHours: profile.cancelCutoffHours,
    closedDays: profile.closedDays,
  };
}

export async function updateBusinessProfileRecord(
  input: UpdateBusinessProfileInput,
): Promise<{ previous: BusinessProfile; updated: BusinessProfile }> {
  const previous = await getOrCreateBusinessProfile();
  const updated = await db.businessProfile.update({
    where: { id: previous.id },
    data: {
      companyName: input.companyName,
      phone: input.phone,
      address: input.address,
      iban: input.iban,
      smsSignature: input.smsSignature,
    },
  });

  return { previous, updated };
}

export async function uploadBusinessLogo(params: {
  buffer: Buffer;
  actor: SessionUser;
}): Promise<{
  profileId: string;
  previousLogoFileId: string | null;
  logoFileId: string;
  logoUrl: string | null;
}> {
  const profile = await getOrCreateBusinessProfile();

  let asset;
  try {
    asset = await uploadPrivateFile({
      buffer: params.buffer,
      ownerType: "business_logo",
      ownerId: profile.id,
      uploadedById: params.actor.id,
    });
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(
      "CONFLICT",
      "Dosya depolama (S3/R2) yapılandırması eksik veya erişilemiyor.",
    );
  }

  await db.businessProfile.update({
    where: { id: profile.id },
    data: { logoFileId: asset.id },
  });

  let logoUrl: string | null = null;
  try {
    const signed = await getSignedFileUrl({
      fileId: asset.id,
      actor: params.actor,
      expiresInSec: 300,
    });
    logoUrl = signed.url;
  } catch {
    logoUrl = null;
  }

  return {
    profileId: profile.id,
    previousLogoFileId: profile.logoFileId,
    logoFileId: asset.id,
    logoUrl,
  };
}
