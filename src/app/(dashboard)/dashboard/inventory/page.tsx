import type { Metadata } from "next";
import { InventoryPageClient } from "@/components/inventory/inventory-page-client";
import { requireRole } from "@/server/dal/guards";
import { listFleetOverview } from "@/server/services/fleet.service";
import { listStockOverview } from "@/server/services/stock.service";

export const metadata: Metadata = {
  title: "Filo & Stok",
};

interface InventoryPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function InventoryPage({ searchParams }: InventoryPageProps) {
  const user = await requireRole(["ADMIN", "OPERATOR"]);
  const sp = await searchParams;
  const tabParam = typeof sp.tab === "string" ? sp.tab : "";
  const initialTab: "fleet" | "stock" = tabParam === "stock" ? "stock" : "fleet";

  const [fleet, stock] = await Promise.all([
    listFleetOverview(),
    listStockOverview(),
  ]);

  return (
    <InventoryPageClient
      drones={fleet.drones}
      batteries={fleet.batteries}
      maintenanceLogs={fleet.maintenanceLogs}
      fleetAlerts={fleet.alerts}
      stocks={stock.stocks}
      movements={stock.movements}
      initialTab={initialTab}
      isAdmin={user.role === "ADMIN"}
    />
  );
}
