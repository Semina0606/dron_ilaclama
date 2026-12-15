import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "@/lib/db";
import { AppError } from "@/server/action";
import { sendPortalInviteEmail } from "@/server/services/customer-mail.service";

export const PORTAL_INVITE_TTL_HOURS = 48;

function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function resolveAppUrl(): string {
  return (process.env.APP_URL?.trim() || "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

export async function createCustomerPortalInvite(params: {
  customerId: string;
  email: string;
  createdById: string;
}): Promise<{
  inviteId: string;
  expiresAt: string;
  emailSent: boolean;
  inviteUrl: string;
}> {
  const email = params.email.trim().toLowerCase();
  const customer = await db.customer.findFirst({
    where: { id: params.customerId, deletedAt: null },
    select: { id: true, fullName: true, userId: true, email: true },
  });

  if (!customer) {
    throw new AppError("NOT_FOUND", "Müşteri kaydı bulunamadı.");
  }
  if (customer.userId) {
    throw new AppError(
      "CONFLICT",
      "Bu müşterinin aktif bir portal hesabı zaten bağlı.",
    );
  }

  const existingUser = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existingUser) {
    throw new AppError(
      "CONFLICT",
      "Bu e-posta adresi sistemde başka bir kullanıcı hesabına kayıtlı.",
    );
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(
    Date.now() + PORTAL_INVITE_TTL_HOURS * 60 * 60 * 1000,
  );

  const invite = await db.$transaction(async (tx) => {
    await tx.customerPortalInvite.updateMany({
      where: { customerId: customer.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    if (!customer.email) {
      await tx.customer.update({
        where: { id: customer.id },
        data: { email },
      });
    }

    return tx.customerPortalInvite.create({
      data: {
        customerId: customer.id,
        email,
        tokenHash,
        expiresAt,
        createdById: params.createdById,
      },
      select: { id: true, expiresAt: true },
    });
  });

  const inviteUrl = `${resolveAppUrl()}/davet/${encodeURIComponent(rawToken)}`;
  const mailResult = await sendPortalInviteEmail({
    to: email,
    customerName: customer.fullName,
    inviteUrl,
    expiresInHours: PORTAL_INVITE_TTL_HOURS,
  });

  return {
    inviteId: invite.id,
    expiresAt: invite.expiresAt.toISOString(),
    emailSent: mailResult.sent,
    inviteUrl,
  };
}

export async function getPortalInviteStatus(rawToken: string): Promise<
  | { valid: true; customerName: string; email: string; expiresAt: string }
  | { valid: false; reason: string }
> {
  if (!rawToken || rawToken.trim().length < 20) {
    return { valid: false, reason: "Davet bağlantısı geçersiz." };
  }

  const tokenHash = hashToken(rawToken.trim());
  const invite = await db.customerPortalInvite.findUnique({
    where: { tokenHash },
    select: {
      email: true,
      expiresAt: true,
      usedAt: true,
      customer: {
        select: { fullName: true, userId: true, deletedAt: true },
      },
    },
  });

  if (!invite || invite.customer.deletedAt) {
    return { valid: false, reason: "Davet bağlantısı geçersiz veya bulunamadı." };
  }
  if (invite.usedAt || invite.customer.userId) {
    return {
      valid: false,
      reason: "Bu davet bağlantısı daha önce kullanılmış.",
    };
  }
  if (invite.expiresAt <= new Date()) {
    return {
      valid: false,
      reason: "Davet bağlantısının süresi dolmuş. Lütfen yeni davet isteyin.",
    };
  }

  return {
    valid: true,
    customerName: invite.customer.fullName,
    email: invite.email,
    expiresAt: invite.expiresAt.toISOString(),
  };
}

export async function acceptCustomerPortalInvite(params: {
  token: string;
  password: string;
}): Promise<{ userId: string; customerId: string; email: string }> {
  const tokenHash = hashToken(params.token.trim());
  const passwordHash = await hashPassword(params.password);

  return db.$transaction(async (tx) => {
    const invite = await tx.customerPortalInvite.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        customerId: true,
        email: true,
        expiresAt: true,
        usedAt: true,
        customer: {
          select: { id: true, fullName: true, userId: true, deletedAt: true },
        },
      },
    });

    if (
      !invite ||
      invite.customer.deletedAt ||
      invite.usedAt ||
      invite.expiresAt <= new Date()
    ) {
      throw new AppError(
        "VALIDATION",
        "Davet bağlantısı geçersiz, kullanılmış veya süresi dolmuş.",
      );
    }

    if (invite.customer.userId) {
      throw new AppError(
        "CONFLICT",
        "Bu müşteri kaydına ait portal hesabı zaten oluşturulmuş.",
      );
    }

    const existingUser = await tx.user.findUnique({
      where: { email: invite.email },
      select: { id: true },
    });
    if (existingUser) {
      throw new AppError(
        "CONFLICT",
        "Bu e-posta adresi zaten kullanımda. Lütfen yöneticinizle iletişime geçin.",
      );
    }

    const now = new Date();
    const user = await tx.user.create({
      data: {
        email: invite.email,
        name: invite.customer.fullName,
        emailVerified: true,
        role: "CUSTOMER",
        isActive: true,
        mustChangePassword: false,
        twoFactorEnabled: false,
      },
      select: { id: true, email: true },
    });

    await tx.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: passwordHash,
      },
    });

    await tx.customer.update({
      where: { id: invite.customerId },
      data: { userId: user.id, email: invite.email },
    });

    await tx.customerPortalInvite.update({
      where: { id: invite.id },
      data: { usedAt: now },
    });

    return { userId: user.id, customerId: invite.customerId, email: user.email };
  });
}
