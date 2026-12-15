"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BatteryDialog,
  DroneDialog,
  MaintenanceDialog,
} from "@/components/inventory/fleet-dialogs";
import { FleetTab } from "@/components/inventory/fleet-tab";
import {
  ChemicalStockDialog,
  StockMovementDialog,
} from "@/components/inventory/stock-dialogs";
import { StockTab } from "@/components/inventory/stock-tab";
import { PageHeader } from "@/components/shared/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  BatteryDTO,
  DroneDTO,
  FleetAlertItem,
  MaintenanceLogDTO,
} from "@/server/services/fleet.service";
import type {
  ChemicalStockDTO,
  StockMovementDTO,
} from "@/server/services/stock.service";

export interface InventoryPageClientProps {
  drones: DroneDTO[];
  batteries: BatteryDTO[];
  maintenanceLogs: MaintenanceLogDTO[];
  fleetAlerts: FleetAlertItem[];
  stocks: ChemicalStockDTO[];
  movements: StockMovementDTO[];
  initialTab: "fleet" | "stock";
  isAdmin: boolean;
}

export function InventoryPageClient({
  drones,
  batteries,
  maintenanceLogs,
  fleetAlerts,
  stocks,
  movements,
  initialTab,
  isAdmin,
}: InventoryPageClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"fleet" | "stock">(initialTab);
  const [droneDialogOpen, setDroneDialogOpen] = useState(false);
  const [editingDrone, setEditingDrone] = useState<DroneDTO | null>(null);
  const [batteryDialogOpen, setBatteryDialogOpen] = useState(false);
  const [editingBattery, setEditingBattery] = useState<BatteryDTO | null>(null);
  const [maintDialogOpen, setMaintDialogOpen] = useState(false);
  const [maintDroneId, setMaintDroneId] = useState<string | null>(null);
  const [stockDialogOpen, setStockDialogOpen] = useState(false);
  const [editingStock, setEditingStock] = useState<ChemicalStockDTO | null>(null);
  const [movementDialogOpen, setMovementDialogOpen] = useState(false);
  const [movementStockId, setMovementStockId] = useState<string | null>(null);

  const lowStockCount = stocks.filter((s) => s.isLowStock).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Filo & Stok"
        description="Dron uçuş saatleri, batarya döngüleri, bakım kayıtları ve ilaç stok hareketleri."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">Aktif Dron</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text)]">
            {drones.filter((d) => d.status === "ACTIVE").length} / {drones.length}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">Batarya</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text)]">
            {batteries.length}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">Bakım / Belge Uyarısı</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--accent-ink)]">
            {fleetAlerts.length}
          </p>
        </div>
        <div className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">Kritik Stok</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[var(--danger-ink)]">
            {lowStockCount}
          </p>
        </div>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v === "stock" ? "stock" : "fleet")}
      >
        <TabsList>
          <TabsTrigger value="fleet">Filo & Bakım ({drones.length})</TabsTrigger>
          <TabsTrigger value="stock">
            İlaç Stoku ({stocks.length})
            {lowStockCount > 0 ? ` · ${lowStockCount} kritik` : ""}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="fleet" className="mt-4">
          <FleetTab
            drones={drones}
            batteries={batteries}
            maintenanceLogs={maintenanceLogs}
            isAdmin={isAdmin}
            onAddDrone={() => {
              setEditingDrone(null);
              setDroneDialogOpen(true);
            }}
            onEditDrone={(d) => {
              setEditingDrone(d);
              setDroneDialogOpen(true);
            }}
            onAddBattery={() => {
              setEditingBattery(null);
              setBatteryDialogOpen(true);
            }}
            onEditBattery={(b) => {
              setEditingBattery(b);
              setBatteryDialogOpen(true);
            }}
            onAddMaintenance={(dId) => {
              setMaintDroneId(dId ?? null);
              setMaintDialogOpen(true);
            }}
          />
        </TabsContent>

        <TabsContent value="stock" className="mt-4">
          <StockTab
            stocks={stocks}
            movements={movements}
            isAdmin={isAdmin}
            onAddStock={() => {
              setEditingStock(null);
              setStockDialogOpen(true);
            }}
            onEditStock={(s) => {
              setEditingStock(s);
              setStockDialogOpen(true);
            }}
            onAddMovement={(sId) => {
              setMovementStockId(sId ?? null);
              setMovementDialogOpen(true);
            }}
          />
        </TabsContent>
      </Tabs>

      <DroneDialog
        open={droneDialogOpen}
        editing={editingDrone}
        onOpenChange={setDroneDialogOpen}
        onSaved={() => router.refresh()}
      />
      <BatteryDialog
        open={batteryDialogOpen}
        editing={editingBattery}
        drones={drones}
        onOpenChange={setBatteryDialogOpen}
        onSaved={() => router.refresh()}
      />
      <MaintenanceDialog
        open={maintDialogOpen}
        defaultDroneId={maintDroneId}
        drones={drones}
        batteries={batteries}
        onOpenChange={setMaintDialogOpen}
        onSaved={() => router.refresh()}
      />
      <ChemicalStockDialog
        open={stockDialogOpen}
        editing={editingStock}
        onOpenChange={setStockDialogOpen}
        onSaved={() => router.refresh()}
      />
      <StockMovementDialog
        open={movementDialogOpen}
        defaultStockId={movementStockId}
        stocks={stocks}
        isAdmin={isAdmin}
        onOpenChange={setMovementDialogOpen}
        onSaved={() => router.refresh()}
      />
    </div>
  );
}
