import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomerDetailClient } from "@/components/customers/customer-detail-client";
import { getIstanbulTodayString } from "@/lib/date";
import { requireRole } from "@/server/dal/guards";
import { getCustomerDetail } from "@/server/services/customer.service";
import { getCustomerStatement } from "@/server/services/finance-reports.service";
import { listCustomerOperationsSummary } from "@/server/services/operation-query.service";
import { listCustomerPriceOverrides } from "@/server/services/pricing.service";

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
  const customer = await getCustomerDetail(id);

  if (!customer) {
    notFound();
  }

  const isAdmin = user.role === "ADMIN";
  const [operations, priceOverrides, statement] = await Promise.all([
    listCustomerOperationsSummary(id, isAdmin),
    isAdmin ? listCustomerPriceOverrides(id) : Promise.resolve([]),
    isAdmin ? getCustomerStatement(id) : Promise.resolve(null),
  ]);

  return (
    <CustomerDetailClient
      customer={customer}
      userRole={user.role}
      operations={operations}
      priceOverrides={priceOverrides}
      statement={statement}
      todayStr={getIstanbulTodayString()}
    />
  );
}
