import { notifyStaffInApp } from "@/server/services/in-app-notification.service";
import { listFleetOverview } from "@/server/services/fleet.service";
import { listStockOverview } from "@/server/services/stock.service";

export interface InventoryAlertsJobResult {
  date: string;
  lowStockCount: number;
  fleetAlertCount: number;
  notified: number;
}

export async function runInventoryAndMaintenanceAlertsJob(params: {
  todayStr: string;
}): Promise<InventoryAlertsJobResult> {
  const [fleet, stock] = await Promise.all([
    listFleetOverview(),
    listStockOverview(),
  ]);

  let notified = 0;

  for (const item of stock.lowStockItems) {
    const count = await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "LOW_STOCK",
      title: `Kritik ilaç stoku: ${item.name}`,
      body: `Mevcut: ${item.currentQuantity} ${item.unitLabel} (Kritik eşik: ${item.criticalThreshold} ${item.unitLabel}).`,
      href: "/dashboard/inventory?tab=stock",
      dedupeKeyBase: `low_stock:${item.id}:${params.todayStr}`,
    });
    notified += count;
  }

  for (const alert of fleet.alerts) {
    const count = await notifyStaffInApp({
      roles: ["ADMIN"],
      type: "MAINTENANCE_DUE",
      title: alert.title,
      body: alert.detail,
      href: "/dashboard/inventory?tab=fleet",
      dedupeKeyBase: `fleet_alert:${alert.id}:${params.todayStr}`,
    });
    notified += count;
  }

  return {
    date: params.todayStr,
    lowStockCount: stock.lowStockItems.length,
    fleetAlertCount: fleet.alerts.length,
    notified,
  };
}
