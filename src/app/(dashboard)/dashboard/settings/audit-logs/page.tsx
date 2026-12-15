import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuditLogsClient } from "@/components/settings/audit-logs-client";
import { getCurrentUser } from "@/server/dal/guards";
import { listAuditLogs } from "@/server/services/audit-query.service";

export const metadata: Metadata = {
  title: "Denetim Kayıtları",
};

interface AuditLogsPageProps {
  searchParams: Promise<{
    page?: string;
    q?: string;
    action?: string;
    entity?: string;
    from?: string;
    to?: string;
  }>;
}

export default async function AuditLogsPage({
  searchParams,
}: AuditLogsPageProps) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "ADMIN") {
    redirect(user.role === "CUSTOMER" ? "/portal" : "/dashboard");
  }

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const filters = {
    query: params.q?.trim() ?? "",
    action: params.action?.trim() ?? "",
    entity: params.entity?.trim() ?? "",
    from: params.from?.trim() ?? "",
    to: params.to?.trim() ?? "",
  };

  const data = await listAuditLogs({
    page,
    pageSize: 25,
    ...filters,
  });

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight sm:text-[28px]">
          Denetim Kayıtları (Audit Log)
        </h1>
        <p className="text-sm text-[var(--text-muted)] sm:text-base">
          Giriş denemeleri, finansal mutasyonlar, rol değişiklikleri ve dışa
          aktarımların salt eklenebilir güvenlik günlüğü.
        </p>
      </div>

      <AuditLogsClient data={data} filters={filters} />
    </div>
  );
}
