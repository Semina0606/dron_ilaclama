import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomerDetailClient } from "@/components/customers/customer-detail-client";
import { getIstanbulTodayString } from "@/lib/date";
import { getEffectiveOrganizationId, requireRole } from "@/server/dal/guards";
import { getCustomerDetail } from "@/server/services/customer.service";
import { getCustomerStatement } from "@/server/services/finance-reports.service";
import { listCustomerOperationsSummary } from "@/server/services/operation-query.service";
import { listCustomerPriceOverrides } from "@/server/services/pricing.service";
import { getFieldSprayHistory } from "@/server/services/spray-log.service";

export const metadata: Metadata = {
  title: "Müşteri Detayı",
};

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const { id } = await params;
  const customer = await getCustomerDetail(id, getEffectiveOrganizationId(user));

  if (!customer) {
    notFound();
  }

  const isAdmin = user.role === "ADMIN";
  const todayStr = getIstanbulTodayString();
  const [operations, priceOverrides, statement, fieldHistories] = await Promise.all([
    listCustomerOperationsSummary(id, isAdmin),
    isAdmin ? listCustomerPriceOverrides(id) : Promise.resolve([]),
    isAdmin ? getCustomerStatement(id) : Promise.resolve(null),
    Promise.all(
      customer.fields.map((f) =>
        getFieldSprayHistory(f.id, user, { referenceDateStr: todayStr }),
      ),
    ),
  ]);

  return (
    <CustomerDetailClient
      customer={customer}
      userRole={user.role}
      operations={operations}
      priceOverrides={priceOverrides}
      statement={statement}
      fieldHistories={fieldHistories}
      todayStr={todayStr}
    />
  );
}
