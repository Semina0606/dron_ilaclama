import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CustomerDetailClient } from "@/components/customers/customer-detail-client";
import { requireRole } from "@/server/dal/guards";
import { getCustomerDetail } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Müşteri Detayı",
};

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["ADMIN", "OPERATOR"]);
  const { id } = await params;
  const customer = await getCustomerDetail(id);

  if (!customer) {
    notFound();
  }

  return <CustomerDetailClient customer={customer} />;
}
