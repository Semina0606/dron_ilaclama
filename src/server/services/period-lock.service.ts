import { db } from "@/lib/db";
import { toDateOnlyString } from "@/lib/date";
import { AppError } from "@/server/action";

type PrismaLike = Pick<typeof db, "periodLock">;

export function toMonthKey(date: Date | string): string {
  const iso = typeof date === "string" ? date.trim() : toDateOnlyString(date);
  return iso.slice(0, 7);
}

export async function isMonthLocked(
  month: string,
  client: PrismaLike = db,
): Promise<boolean> {
  const lock = await client.periodLock.findUnique({
    where: { month },
    select: { unlockedAt: true },
  });
  return Boolean(lock && lock.unlockedAt === null);
}

export async function assertMonthNotLocked(
  date: Date | string,
  client: PrismaLike = db,
): Promise<void> {
  const month = toMonthKey(date);
  const locked = await isMonthLocked(month, client);
  if (locked) {
    throw new AppError(
      "CONFLICT",
      `${month} dönemi kapatıldığı için kayıt eklenemez veya düzeltilemez. İşlem için önce dönemi geçici olarak açın.`,
    );
  }
}

export interface PeriodLockDTO {
  id: string;
  month: string;
  isLocked: boolean;
  lockedByName: string;
  lockedAt: string;
  note: string | null;
  unlockedByName: string | null;
  unlockedAt: string | null;
  unlockReason: string | null;
}

export async function lockPeriodRecord(
  month: string,
  actorId: string,
  note?: string,
): Promise<{ id: string; month: string }> {
  const existing = await db.periodLock.findUnique({
    where: { month },
    select: { id: true, unlockedAt: true },
  });

  if (existing && existing.unlockedAt === null) {
    throw new AppError("CONFLICT", `${month} dönemi zaten kilitli.`);
  }

  const row = await db.periodLock.upsert({
    where: { month },
    create: {
      month,
      lockedById: actorId,
      lockedAt: new Date(),
      note: note?.trim() || null,
      unlockedAt: null,
      unlockedById: null,
      unlockReason: null,
    },
    update: {
      lockedById: actorId,
      lockedAt: new Date(),
      note: note?.trim() || null,
      unlockedAt: null,
      unlockedById: null,
      unlockReason: null,
    },
    select: { id: true, month: true },
  });

  return row;
}

export async function unlockPeriodRecord(
  month: string,
  actorId: string,
  reason: string,
): Promise<{ id: string; month: string }> {
  const existing = await db.periodLock.findUnique({
    where: { month },
    select: { id: true, unlockedAt: true },
  });

  if (!existing || existing.unlockedAt !== null) {
    throw new AppError("CONFLICT", `${month} dönemi zaten açık.`);
  }

  const row = await db.periodLock.update({
    where: { month },
    data: {
      unlockedById: actorId,
      unlockedAt: new Date(),
      unlockReason: reason.trim(),
    },
    select: { id: true, month: true },
  });

  return row;
}

export async function listPeriodLocks(): Promise<PeriodLockDTO[]> {
  const rows = await db.periodLock.findMany({
    orderBy: { month: "desc" },
    take: 36,
    select: {
      id: true,
      month: true,
      lockedAt: true,
      note: true,
      unlockedAt: true,
      unlockReason: true,
      lockedBy: { select: { name: true, email: true } },
      unlockedBy: { select: { name: true, email: true } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    month: r.month,
    isLocked: r.unlockedAt === null,
    lockedByName: r.lockedBy.name || r.lockedBy.email,
    lockedAt: r.lockedAt.toISOString(),
    note: r.note,
    unlockedByName: r.unlockedBy
      ? r.unlockedBy.name || r.unlockedBy.email
      : null,
    unlockedAt: r.unlockedAt ? r.unlockedAt.toISOString() : null,
    unlockReason: r.unlockReason,
  }));
}
