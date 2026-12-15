import { runAppointmentRemindersJob } from "@/server/jobs/appointment-reminders.job";
import { runCleanupJob } from "@/server/jobs/cleanup.job";
import { runFollowUpRemindersJob } from "@/server/jobs/follow-up-reminders.job";
import { runInventoryAndMaintenanceAlertsJob } from "@/server/jobs/inventory-alerts.job";
import { runPaymentRemindersJob } from "@/server/jobs/payment-reminders.job";
import { runWeatherAlertsJob } from "@/server/jobs/weather-alerts.job";
import { runRecurringExpensesForDate } from "@/server/services/finance-advanced.service";
import { logger } from "@/server/services/logger";
import { notifyCronFailure } from "@/server/services/monitoring.service";

export interface DailyCronJobDefinition {
  name: string;
  run: (ctx: { todayStr: string; now: Date }) => Promise<unknown>;
}

export interface DailyCronJobOutcome {
  ok: boolean;
  durationMs: number;
  result?: unknown;
  error?: string;
}

export interface DailyCronSummary {
  date: string;
  totalJobs: number;
  succeeded: number;
  failed: number;
  jobs: Record<string, DailyCronJobOutcome>;
}

export const DEFAULT_DAILY_CRON_JOBS: readonly DailyCronJobDefinition[] = [
  {
    name: "paymentReminders",
    run: ({ todayStr, now }) => runPaymentRemindersJob({ todayStr, now }),
  },
  {
    name: "appointmentReminders",
    run: ({ todayStr, now }) => runAppointmentRemindersJob({ todayStr, now }),
  },
  {
    name: "recurringExpenses",
    run: ({ todayStr }) => runRecurringExpensesForDate(todayStr),
  },
  {
    name: "followUpReminders",
    run: ({ todayStr, now }) => runFollowUpRemindersJob({ todayStr, now }),
  },
  {
    name: "cleanup",
    run: ({ now }) => runCleanupJob(now),
  },
  {
    name: "inventoryAndMaintenanceAlerts",
    run: ({ todayStr }) => runInventoryAndMaintenanceAlertsJob({ todayStr }),
  },
  {
    name: "weatherAlerts",
    run: ({ todayStr, now }) => runWeatherAlertsJob({ todayStr, now }),
  },
];

export async function runDailyJobs(params: {
  todayStr: string;
  now?: Date;
  jobs?: readonly DailyCronJobDefinition[];
}): Promise<DailyCronSummary> {
  const now = params.now ?? new Date();
  const jobList = params.jobs ?? DEFAULT_DAILY_CRON_JOBS;
  const outcomes: Record<string, DailyCronJobOutcome> = {};
  let succeeded = 0;
  let failed = 0;

  for (const job of jobList) {
    const startedAt = Date.now();
    try {
      const result = await job.run({ todayStr: params.todayStr, now });
      outcomes[job.name] = {
        ok: true,
        durationMs: Date.now() - startedAt,
        result,
      };
      succeeded += 1;
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : String(err);
      logger.error(
        { job: job.name, date: params.todayStr, errMessage },
        "Günlük cron görevi hata ile sonlandı; diğer görevler devam ediyor.",
      );
      outcomes[job.name] = {
        ok: false,
        durationMs: Date.now() - startedAt,
        error: "Görev yürütülürken hata oluştu.",
      };
      failed += 1;
    }
  }

  const summary: DailyCronSummary = {
    date: params.todayStr,
    totalJobs: jobList.length,
    succeeded,
    failed,
    jobs: outcomes,
  };

  logger.info(
    {
      event: "daily_cron_completed",
      date: summary.date,
      totalJobs: summary.totalJobs,
      succeeded: summary.succeeded,
      failed: summary.failed,
    },
    "Günlük cron görev paketi tamamlandı.",
  );

  if (summary.failed > 0) {
    const failedJobs = Object.entries(outcomes)
      .filter(([, outcome]) => !outcome.ok)
      .map(([name]) => name);
    await notifyCronFailure({
      date: summary.date,
      failedJobs,
      totalJobs: summary.totalJobs,
      succeeded: summary.succeeded,
      failed: summary.failed,
    }).catch(() => undefined);
  }

  return summary;
}
