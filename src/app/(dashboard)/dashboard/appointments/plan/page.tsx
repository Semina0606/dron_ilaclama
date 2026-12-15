import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DayPlanAdminBoard } from "@/components/appointments/day-plan-admin-board";
import { DayPlanDateBar } from "@/components/appointments/day-plan-date-bar";
import { DayPlanOperatorMobile } from "@/components/appointments/day-plan-operator-mobile";
import { FollowUpPanel } from "@/components/appointments/follow-up-panel";
import { PageHeader } from "@/components/shared/page-header";
import { formatDateTR, getIstanbulTodayString } from "@/lib/date";
import { requireRole } from "@/server/dal/guards";
import { getDayPlanPageData } from "@/server/services/day-plan.service";
import {
  getSeasonSettings,
  listFollowUps,
} from "@/server/services/season-followup.service";

export const metadata: Metadata = {
  title: "Gün Planı & Rota",
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function DayPlanPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const sp = await searchParams;
  const rawDate = typeof sp.date === "string" ? sp.date.trim() : "";
  const dateStr = ISO_DATE_RE.test(rawDate) ? rawDate : getIstanbulTodayString();
  const isAdmin = user.role === "ADMIN";

  const [planData, seasonSettings, followUps] = await Promise.all([
    getDayPlanPageData(dateStr, user),
    getSeasonSettings(),
    isAdmin
      ? listFollowUps({ status: "OPEN", limit: 50 })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/dashboard/appointments"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span>Randevulara Dön</span>
        </Link>
        <DayPlanDateBar date={dateStr} />
      </div>

      <PageHeader
        title="Gün Planı & Rota"
        description={
          isAdmin
            ? `${formatDateTR(dateStr)} tarihli onaylı randevuları bölgeye göre gruplayın, operatörlere atayıp sürükle-bırak ile sıralayın.`
            : `${formatDateTR(dateStr)} tarihli saha rotanız ve tek dokunuş işlem kartlarınız.`
        }
      />

      {isAdmin ? (
        <>
          <DayPlanAdminBoard key={dateStr} data={planData} />
          <FollowUpPanel followUps={followUps} />
        </>
      ) : (
        <DayPlanOperatorMobile
          plan={planData.plans[0] ?? null}
          cropTemplates={seasonSettings.followUpCropTemplates}
        />
      )}
    </div>
  );
}
