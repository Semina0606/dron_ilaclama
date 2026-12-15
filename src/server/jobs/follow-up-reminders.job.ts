import { db } from "@/lib/db";
import {
  formatDateTR,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/date";
import { notifyStaffInApp } from "@/server/services/in-app-notification.service";

export interface FollowUpReminderJobResult {
  checked: number;
  notifiedFollowUps: number;
  notificationsCreated: number;
}

export async function runFollowUpRemindersJob(params: {
  todayStr: string;
  now?: Date;
}): Promise<FollowUpReminderJobResult> {
  const now = params.now ?? new Date();
  const todayDate = parseDateOnly(params.todayStr);

  const dueFollowUps = await db.followUp.findMany({
    where: {
      status: "OPEN",
      dueDate: { lte: todayDate },
      notifiedAt: null,
    },
    orderBy: { dueDate: "asc" },
    take: 100,
    include: {
      customer: { select: { fullName: true } },
      field: { select: { name: true, cropType: true } },
    },
  });

  let notifiedFollowUps = 0;
  let notificationsCreated = 0;

  for (const item of dueFollowUps) {
    const dueStr = toDateOnlyString(item.dueDate);
    const created = await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "FOLLOW_UP_DUE",
      title: `Tekrar ilaçlama zamanı: ${item.customer.fullName}`,
      body: `${item.field.name} (${item.field.cropType}) — ${item.reason} (Plan: ${formatDateTR(dueStr)}). Onaylı mesaj veya randevu önerisi gönderebilirsiniz.`,
      href: "/dashboard/appointments/plan",
      dedupeKeyBase: `followup_due:${item.id}:${params.todayStr}`,
    });

    await db.followUp.update({
      where: { id: item.id },
      data: { notifiedAt: now },
    });

    notifiedFollowUps += 1;
    notificationsCreated += created;
  }

  return {
    checked: dueFollowUps.length,
    notifiedFollowUps,
    notificationsCreated,
  };
}
