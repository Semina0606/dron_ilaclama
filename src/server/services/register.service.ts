import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { getAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import type { RegisterCustomerInput } from "@/lib/validators/auth";
import { AppError } from "@/server/action";
import { DEFAULT_ORGANIZATION_ID } from "@/server/dal/guards";
import { logAudit } from "@/server/services/audit.service";
import { formatRateLimitMessage } from "@/server/services/auth.service";
import { notifyStaffInApp } from "@/server/services/in-app-notification.service";
import { logger, maskPiiString } from "@/server/services/logger";
import * as ratelimit from "@/server/services/ratelimit.service";

export const REGISTER_RATE_LIMIT = 5;
export const REGISTER_RATE_WINDOW_SEC = 900;

function buildRegisterRateKey(ip: string | null): string {
  const normalizedIp = (ip?.trim() || "unknown").toLowerCase();
  return `register:${normalizedIp}`;
}

function slugifyCompanyName(name: string): string {
  const base = name
    .toLowerCase()
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ş", "s")
    .replaceAll("ı", "i")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  const suffix = crypto.randomBytes(2).toString("hex");
  return `${base || "isletme"}-${suffix}`;
}

export interface RegisterCustomerResult {
  signedIn: boolean;
  redirectTo: string;
  organizationSlug?: string;
}

export async function registerCustomerAccount(params: {
  input: RegisterCustomerInput;
  ip: string | null;
  requestHeaders: Headers;
}): Promise<RegisterCustomerResult> {
  if (params.input.website.trim().length > 0) {
    throw new AppError("VALIDATION", "İstek doğrulanamadı. Lütfen tekrar deneyin.");
  }

  const rateKey = buildRegisterRateKey(params.ip);
  const existingLimit = await ratelimit.check(rateKey, REGISTER_RATE_LIMIT);
  if (existingLimit && !existingLimit.allowed) {
    throw new AppError(
      "RATE_LIMITED",
      formatRateLimitMessage(existingLimit.retryAfterSec),
      { retryAfterSec: existingLimit.retryAfterSec },
    );
  }

  const hit = await ratelimit.hit(
    rateKey,
    REGISTER_RATE_LIMIT,
    REGISTER_RATE_WINDOW_SEC,
  );
  if (!hit.allowed) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((hit.resetAt.getTime() - Date.now()) / 1000),
    );
    throw new AppError(
      "RATE_LIMITED",
      formatRateLimitMessage(retryAfterSec),
      { retryAfterSec },
    );
  }

  const email = params.input.email.trim().toLowerCase();
  const maskedEmail = maskPiiString(email);
  const accountType = params.input.accountType ?? "CUSTOMER";

  const existingUser = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    await logAudit({
      action: "SELF_REGISTER_CONFLICT",
      entity: "User",
      entityId: maskedEmail,
      newData: { email: maskedEmail, accountType },
      ip: params.ip,
    });
    throw new AppError(
      "CONFLICT",
      "Bu e-posta adresiyle zaten bir hesap bulunuyor. Giriş yapabilirsiniz.",
    );
  }

  const passwordHash = await hashPassword(params.input.password);
  const now = new Date();

  if (accountType === "ADMIN") {
    const companyName = params.input.companyName.trim();
    if (companyName.length < 2) {
      throw new AppError(
        "VALIDATION",
        "Yönetici hesabı için şirket / işletme adı zorunludur.",
      );
    }

    const orgSlug = slugifyCompanyName(companyName);
    const created = await db.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: companyName,
          slug: orgSlug,
          isActive: true,
        },
        select: { id: true, slug: true, name: true },
      });

      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          email,
          name: params.input.fullName,
          emailVerified: false,
          role: "ADMIN",
          isActive: true,
          mustChangePassword: false,
          twoFactorEnabled: false,
        },
        select: { id: true, role: true },
      });

      await tx.account.create({
        data: {
          accountId: user.id,
          providerId: "credential",
          userId: user.id,
          password: passwordHash,
        },
      });

      return { organization, user };
    });

    await logAudit({
      organizationId: created.organization.id,
      userId: created.user.id,
      action: "ORGANIZATION_SELF_REGISTERED",
      entity: "Organization",
      entityId: created.organization.id,
      newData: {
        role: "ADMIN",
        email: maskedEmail,
        slug: created.organization.slug,
      },
      ip: params.ip,
    });

    let signedIn = false;
    try {
      await getAuth().api.signInEmail({
        body: { email, password: params.input.password },
        headers: params.requestHeaders,
      });
      signedIn = true;
    } catch (err) {
      logger.warn(
        { errName: err instanceof Error ? err.name : "UnknownError" },
        "Şirket kaydı sonrası otomatik oturum açma başarısız oldu.",
      );
    }

    return {
      signedIn,
      redirectTo: signedIn ? "/dashboard" : "/login",
      organizationSlug: created.organization.slug,
    };
  }

  const requestedSlug = params.input.organizationSlug?.trim().toLowerCase() ?? "";
  const targetOrganization = requestedSlug
    ? await db.organization.findFirst({
        where: { slug: requestedSlug, isActive: true },
        select: { id: true, slug: true },
      })
    : await db.organization.findUnique({
        where: { id: DEFAULT_ORGANIZATION_ID },
        select: { id: true, slug: true },
      });

  if (!targetOrganization) {
    throw new AppError(
      "VALIDATION",
      "Belirtilen firma kodu bulunamadı. Lütfen hizmet aldığınız firmadan doğru kodu alın.",
    );
  }

  const existingCustomer = await db.customer.findFirst({
    where: {
      organizationId: targetOrganization.id,
      deletedAt: null,
      OR: [{ email }, { phone: params.input.phone }],
    },
    select: { id: true },
  });

  if (existingCustomer) {
    await logAudit({
      organizationId: targetOrganization.id,
      action: "CUSTOMER_SELF_REGISTER_CONFLICT",
      entity: "User",
      entityId: maskedEmail,
      newData: { email: maskedEmail },
      ip: params.ip,
    });
    throw new AppError(
      "CONFLICT",
      "Bu e-posta veya telefon numarasıyla zaten bir kayıt bulunuyor. Giriş yapabilir veya işletmemizle iletişime geçebilirsiniz.",
    );
  }

  const created = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        organizationId: targetOrganization.id,
        email,
        name: params.input.fullName,
        emailVerified: false,
        role: "CUSTOMER",
        isActive: true,
        mustChangePassword: false,
        twoFactorEnabled: false,
      },
      select: { id: true, email: true, name: true, role: true },
    });

    await tx.account.create({
      data: {
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: passwordHash,
      },
    });

    const customer = await tx.customer.create({
      data: {
        organizationId: targetOrganization.id,
        userId: user.id,
        fullName: params.input.fullName,
        phone: params.input.phone,
        email,
        region: params.input.region,
        consentAt: now,
      },
      select: { id: true },
    });

    return { user, customer };
  });

  await logAudit({
    organizationId: targetOrganization.id,
    userId: created.user.id,
    action: "CUSTOMER_SELF_REGISTERED",
    entity: "Customer",
    entityId: created.customer.id,
    newData: {
      role: created.user.role,
      email: maskedEmail,
      region: params.input.region,
    },
    ip: params.ip,
  });

  try {
    await notifyStaffInApp({
      organizationId: targetOrganization.id,
      roles: ["ADMIN"],
      type: "SYSTEM",
      title: `Yeni müşteri kaydı: ${params.input.fullName}`,
      body: `${params.input.region} bölgesinden portal hesabı oluşturuldu.`,
      href: `/dashboard/customers/${created.customer.id}`,
      dedupeKeyBase: `customer_reg:${created.customer.id}`,
    });
  } catch (err) {
    logger.warn(
      { errName: err instanceof Error ? err.name : "UnknownError" },
      "Yeni müşteri kaydı bildirimi gönderilemedi.",
    );
  }

  let signedIn = false;
  try {
    await getAuth().api.signInEmail({
      body: { email, password: params.input.password },
      headers: params.requestHeaders,
    });
    signedIn = true;
  } catch (err) {
    logger.warn(
      { errName: err instanceof Error ? err.name : "UnknownError" },
      "Kayıt sonrası otomatik oturum açma başarısız oldu.",
    );
  }

  return {
    signedIn,
    redirectTo: signedIn ? "/portal" : "/login",
    organizationSlug: targetOrganization.slug,
  };
}
