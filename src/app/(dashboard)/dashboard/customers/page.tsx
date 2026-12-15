import type { Metadata } from "next";
import { CustomersListClient } from "@/components/customers/customers-list-client";
import { requireRole } from "@/server/dal/guards";
import { listCustomers } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Müşteriler & Tarlalar",
};

interface CustomersPageProps {
  searchParams: Promise<{
    page?: string;
    q?: string;
    tag?: string;
    region?: string;
  }>;
}

export default async function CustomersPage({ searchParams }: CustomersPageProps) {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const sp = await searchParams;
  const page = Number.parseInt(sp.page ?? "1", 10) || 1;
  const q = sp.q?.trim() ?? "";
  const tag = sp.tag?.trim() ?? "";
  const region = sp.region?.trim() ?? "";

  const data = await listCustomers({
    page,
    pageSize: 20,
    query: q,
    tag,
    region,
  });

  return (
    <CustomersListClient
      data={data}
      initialQuery={q}
      initialTag={tag}
      initialRegion={region}
      userRole={user.role}
    />
  );
}
