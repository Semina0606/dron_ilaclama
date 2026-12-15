import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  formatDateTR,
  getDayOfWeekFromDateOnly,
  getIstanbulTodayString,
  parseDateOnly,
  TIME_SLOT_CONFIG,
  type AppointmentTimeSlotKey,
} from "@/lib/date";
import { AppError } from "@/server/action";
import { sendAppointmentStatusEmail } from "@/server/services/customer-mail.service";

export interface AppointmentDTO {
  id: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  customerRegion: string;
  fieldId: string | null;
  fieldName: string | null;
  fieldLocation: string;
  date: string;
  timeSlot: AppointmentTimeSlotKey;
  estimatedDecare: string;
  serviceType: string;
  status: "PENDING" | "APPROVED" | "COMPLETED" | "CANCELLED";
  source: "ADMIN" | "PORTAL" | "PUBLIC";
  cancelReason: string | null;
  preferredNote: string | null;
  createdAt: string;
}

export interface BlockedDateDTO {
  id: string;
  date: string;
  reason: string;
}

const STATUS_LABELS_TR: Record<AppointmentDTO["status"], string> = {
  PENDING: "Onay Bekliyor",
  APPROVED: "Onaylandı",
  COMPLETED: "Tamamlandı",
  CANCELLED: "İptal Edildi",
};

function isSerializationError(err: unknown): boolean {
  return (
    err instanceof Prisma.PrismaClientKnownRequestError &&
    err.code === "P2034"
  );
}

/**
 * Tek Serializable transaction icinde kapali gun, bloke gun ve dilim/gunluk kapasiteyi denetler.
 */
export async function assertDateAndCapacityInTx(
  tx: Prisma.TransactionClient,
  params: {
    dateStr: string;
    timeSlot: AppointmentTimeSlotKey;
    excludeAppointmentId?: string;
  },
): Promise<Date> {
  const todayStr = getIstanbulTodayString();
  if (params.dateStr < todayStr) {
    throw new AppError(
      "VALIDATION",
      "Geçmiş bir tarih için randevu oluşturulamaz.",
    );
  }

  const targetDate = parseDateOnly(params.dateStr);
  const weekday = getDayOfWeekFromDateOnly(params.dateStr);

  const [profile, blocked, activeForDay] = await Promise.all([
    tx.businessProfile.findUnique({
      where: { singletonKey: "default" },
      select: { dailyCapacity: true, slotCapacity: true, closedDays: true },
    }),
    tx.blockedDate.findUnique({
      where: { date: targetDate },
      select: { reason: true },
    }),
    tx.appointment.findMany({
      where: {
        date: targetDate,
        deletedAt: null,
        status: { in: ["PENDING", "APPROVED"] },
        ...(params.excludeAppointmentId
          ? { id: { not: params.excludeAppointmentId } }
          : {}),
      },
      select: { id: true, timeSlot: true },
    }),
  ]);

  const dailyCapacity = Math.max(1, profile?.dailyCapacity ?? 3);
  const slotCapacity = Math.max(1, profile?.slotCapacity ?? 1);
  const closedDays = profile?.closedDays ?? [];

  if (closedDays.includes(weekday)) {
    throw new AppError(
      "CONFLICT",
      "Seçilen gün haftalık kapalı gün olarak tanımlı. Lütfen başka bir tarih seçin.",
    );
  }

  if (blocked) {
    throw new AppError(
      "CONFLICT",
      `Seçilen tarih kapalıdır (${blocked.reason}). Lütfen başka bir tarih seçin.`,
    );
  }

  if (activeForDay.length >= dailyCapacity) {
    throw new AppError(
      "CONFLICT",
      `${formatDateTR(params.dateStr)} tarihi için günlük randevu kapasitesi doludur.`,
    );
  }

  const slotCount = activeForDay.filter(
    (a) => a.timeSlot === params.timeSlot,
  ).length;
  if (slotCount >= slotCapacity) {
    throw new AppError(
      "CONFLICT",
      `${formatDateTR(params.dateStr)} ${TIME_SLOT_CONFIG[params.timeSlot].label} dilimi doludur. Lütfen farklı bir zaman dilimi seçin.`,
    );
  }

  return targetDate;
}

export async function runWithCapacityLock<T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await db.$transaction(work, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (err) {
    if (isSerializationError(err)) {
      throw new AppError(
        "CONFLICT",
        "Aynı tarih ve zaman dilimi için eşzamanlı bir talep işlendi. Lütfen müsaitliği yeniden kontrol edin.",
      );
    }
    throw err;
  }
}

export async function notifyAppointmentStatus(params: {
  to: string | null;
  customerName: string;
  status: AppointmentDTO["status"];
  dateStr: string;
  timeSlot: AppointmentTimeSlotKey;
  fieldName?: string | null;
  note?: string | null;
}) {
  // TODO(FAZ7): InAppNotification kaydı oluştur (admin & müşteri uygulama içi bildirimleri)
  if (!params.to) return;
  await sendAppointmentStatusEmail({
    to: params.to,
    customerName: params.customerName,
    statusLabel: STATUS_LABELS_TR[params.status],
    dateLabel: formatDateTR(params.dateStr),
    timeSlotLabel: `${TIME_SLOT_CONFIG[params.timeSlot].label} (${TIME_SLOT_CONFIG[params.timeSlot].rangeLabel})`,
    fieldName: params.fieldName,
    note: params.note,
  }).catch(() => undefined);
}
