import type { Metadata } from "next";
import { CustomersListClient } from "@/components/customers/customers-list-client";
import { getEffectiveOrganizationId, requireRole } from "@/server/dal/guards";
import { listCustomers } from "@/server/services/customer.service";
import { getCustomerBalancesMap } from "@/server/services/finance-reports.service";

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
    organizationId: getEffectiveOrganizationId(user),
    page,
    pageSize: 20,
    query: q,
    tag,
    region,
  });

  const balancesRecord: Record<string, { balance: string; isAdvance: boolean }> =
    {};
  if (user.role === "ADMIN" && data.items.length > 0) {
    const map = await getCustomerBalancesMap(data.items.map((i) => i.id));
    for (const [custId, info] of map.entries()) {
      balancesRecord[custId] = {
        balance: info.balance,
        isAdvance: info.isAdvance,
      };
    }
  }

  return (
    <CustomersListClient
      data={data}
      initialQuery={q}
      initialTag={tag}
      initialRegion={region}
      userRole={user.role}
      balances={balancesRecord}
    />
  );
}
