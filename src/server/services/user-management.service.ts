import { hashPassword } from "better-auth/crypto";
import { db } from "@/lib/db";
import { AppError } from "@/server/action";
import type { Role } from "@/server/dal/guards";

export interface ManagedUserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  twoFactorEnabled: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

export async function listManagedUsers(params?: {
  organizationId?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ items: ManagedUserRow[]; total: number }> {
  const page = Math.max(1, params?.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, params?.pageSize ?? 20));
  const where = params?.organizationId
    ? { organizationId: params.organizationId }
    : undefined;

  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        twoFactorEnabled: true,
        mustChangePassword: true,
        createdAt: true,
      },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.user.count({ where }),
  ]);

  return {
    items: rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      twoFactorEnabled: u.twoFactorEnabled,
      mustChangePassword: u.mustChangePassword,
      createdAt: u.createdAt.toISOString(),
    })),
    total,
  };
}

export async function createManagedUser(params: {
  organizationId?: string;
  name: string;
  email: string;
  password: string;
  role: Role;
}): Promise<ManagedUserRow> {
  const email = params.email.trim().toLowerCase();
  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(
      "CONFLICT",
      "Bu e-posta adresi ile kayıtlı bir kullanıcı zaten mevcut.",
    );
  }

  const passwordHash = await hashPassword(params.password);

  const created = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        ...(params.organizationId ? { organizationId: params.organizationId } : {}),
        name: params.name.trim(),
        email,
        emailVerified: true,
        role: params.role,
        isActive: true,
        mustChangePassword: true,
        twoFactorEnabled: false,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        twoFactorEnabled: true,
        mustChangePassword: true,
        createdAt: true,
      },
    });

    await tx.account.create({
      data: {
        userId: user.id,
        accountId: user.id,
        providerId: "credential",
        password: passwordHash,
      },
    });

    return user;
  });

  return {
    ...created,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function updateManagedUserRole(params: {
  actorUserId: string;
  targetUserId: string;
  role: Role;
}): Promise<{ oldRole: Role; newRole: Role }> {
  if (params.actorUserId === params.targetUserId) {
    throw new AppError(
      "FORBIDDEN",
      "Kendi yönetici rolünüzü değiştiremezsiniz.",
    );
  }

  const target = await db.user.findUnique({
    where: { id: params.targetUserId },
    select: { id: true, role: true, isActive: true },
  });

  if (!target) {
    throw new AppError("NOT_FOUND", "Kullanıcı bulunamadı.");
  }

  if (target.role === "ADMIN" && params.role !== "ADMIN") {
    const activeAdmins = await db.user.count({
      where: { role: "ADMIN", isActive: true },
    });
    if (activeAdmins <= 1) {
      throw new AppError(
        "CONFLICT",
        "Sistemde en az bir aktif yönetici bulunmalıdır.",
      );
    }
  }

  await db.user.update({
    where: { id: target.id },
    data: { role: params.role },
  });

  return { oldRole: target.role, newRole: params.role };
}

export async function toggleManagedUserActive(params: {
  actorUserId: string;
  targetUserId: string;
  isActive: boolean;
}): Promise<{ oldIsActive: boolean; newIsActive: boolean }> {
  if (params.actorUserId === params.targetUserId && !params.isActive) {
    throw new AppError(
      "FORBIDDEN",
      "Kendi hesabınızı pasifleştiremezsiniz.",
    );
  }

  const target = await db.user.findUnique({
    where: { id: params.targetUserId },
    select: { id: true, role: true, isActive: true },
  });

  if (!target) {
    throw new AppError("NOT_FOUND", "Kullanıcı bulunamadı.");
  }

  if (target.role === "ADMIN" && !params.isActive) {
    const activeAdmins = await db.user.count({
      where: { role: "ADMIN", isActive: true },
    });
    if (activeAdmins <= 1) {
      throw new AppError(
        "CONFLICT",
        "Son aktif yönetici hesabı pasifleştirilemez.",
      );
    }
  }

  await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: target.id },
      data: { isActive: params.isActive },
    });
    if (!params.isActive) {
      await tx.session.deleteMany({
        where: { userId: target.id },
      });
    }
  });

  return { oldIsActive: target.isActive, newIsActive: params.isActive };
}

export async function updateOwnProfileName(params: {
  userId: string;
  name: string;
}): Promise<{ oldName: string; name: string }> {
  const existing = await db.user.findUnique({
    where: { id: params.userId },
    select: { id: true, name: true },
  });
  if (!existing) {
    throw new AppError("NOT_FOUND", "Kullanıcı bulunamadı.");
  }

  const nextName = params.name.trim();
  const updated = await db.user.update({
    where: { id: existing.id },
    data: { name: nextName },
    select: { name: true },
  });

  return { oldName: existing.name, name: updated.name };
}
