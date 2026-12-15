import type { Metadata } from "next";
import { OperationsPageClient } from "@/components/operations/operations-page-client";
import { requireRole } from "@/server/dal/guards";
import {
  getOperationFormOptions,
  listOperations,
} from "@/server/services/operation-query.service";
import type { OperationStatusValue } from "@/server/services/operation-types";
import { listQuotes } from "@/server/services/quote-query.service";
import { getSeasonSettings } from "@/server/services/season-followup.service";

export const metadata: Metadata = {
  title: "İlaçlama Operasyonları",
};

const VALID_STATUSES = new Set<OperationStatusValue>([
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

interface OperationsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function pickStr(val: string | string[] | undefined): string {
  return typeof val === "string" ? val.trim() : "";
}

export default async function OperationsPage({
  searchParams,
}: OperationsPageProps) {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const sp = await searchParams;
  const isAdmin = user.role === "ADMIN";

  const pageRaw = Number.parseInt(pickStr(sp.page) || "1", 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const statusRaw = pickStr(sp.status);
  const status: OperationStatusValue | "ALL" = VALID_STATUSES.has(
    statusRaw as OperationStatusValue,
  )
    ? (statusRaw as OperationStatusValue)
    : "ALL";

  const customerId = pickStr(sp.customerId) || "ALL";
  const operatorId = isAdmin ? pickStr(sp.operatorId) || "ALL" : user.id;
  const dateFrom = ISO_DATE_RE.test(pickStr(sp.dateFrom))
    ? pickStr(sp.dateFrom)
    : "";
  const dateTo = ISO_DATE_RE.test(pickStr(sp.dateTo)) ? pickStr(sp.dateTo) : "";

  const tabParam = pickStr(sp.tab);
  const initialTab: "operations" | "quotes" =
    isAdmin && tabParam === "quotes" ? "quotes" : "operations";

  const openNewOnLoad = isAdmin && pickStr(sp.new) === "1";
  const initialAppointmentId = isAdmin ? pickStr(sp.appointmentId) || null : null;

  const [listData, formOptions, quotesData, seasonSettings] = await Promise.all([
    listOperations({
      actor: user,
      page,
      customerId,
      operatorId,
      status,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    }),
    getOperationFormOptions(user),
    isAdmin ? listQuotes({ page: 1, pageSize: 30 }) : Promise.resolve(null),
    getSeasonSettings(),
  ]);

  return (
    <OperationsPageClient
      userRole={user.role}
      listData={listData}
      quotesData={quotesData}
      formOptions={formOptions}
      cropTemplates={seasonSettings.followUpCropTemplates}
      initialTab={initialTab}
      openNewOnLoad={openNewOnLoad}
      initialAppointmentId={initialAppointmentId}
      filters={{
        customerId,
        operatorId: isAdmin ? operatorId : "ALL",
        status,
        dateFrom,
        dateTo,
      }}
    />
  );
}
