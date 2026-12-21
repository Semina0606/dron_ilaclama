"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { getIstanbulTodayString } from "@/lib/date";
import {
  createBatteryAction,
  createDroneAction,
  createMaintenanceLogAction,
  updateBatteryAction,
  updateDroneAction,
} from "@/server/actions/inventory.actions";
import type { BatteryDTO, DroneDTO } from "@/server/services/fleet.service";

const SELECT_CLS =
  "min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]";

export function DroneDialog(props: {
  open: boolean;
  editing: DroneDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  if (!props.open) return null;
  return <DroneDialogInner {...props} />;
}

function DroneDialogInner({
  editing,
  onOpenChange,
  onSaved,
}: {
  editing: DroneDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [model, setModel] = useState(editing?.model ?? "DJI Agras T40");
  const [serialNo, setSerialNo] = useState(editing?.serialNo ?? "");
  const [totalFlightHours, setTotalFlightHours] = useState(
    editing?.totalFlightHours ?? "0.00",
  );
  const [nextMaintenanceHours, setNextMaintenanceHours] = useState(
    editing?.nextMaintenanceHours ?? "100.00",
  );
  const [warnBefore, setWarnBefore] = useState(
    editing?.maintenanceWarnBeforeHours ?? "10.00",
  );
  const [status, setStatus] = useState<"ACTIVE" | "MAINTENANCE" | "RETIRED">(
    editing?.status ?? "ACTIVE",
  );
  const [pilotLicenseExpiry, setPilotLicenseExpiry] = useState(
    editing?.pilotLicenseExpiry ?? "",
  );
  const [insuranceExpiry, setInsuranceExpiry] = useState(
    editing?.insuranceExpiry ?? "",
  );
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        name,
        model,
        serialNo,
        totalFlightHours,
        nextMaintenanceHours,
        maintenanceWarnBeforeHours: warnBefore,
        status,
        lastMaintenanceAt: editing?.lastMaintenanceAt ?? null,
        pilotLicenseExpiry: pilotLicenseExpiry || null,
        insuranceExpiry: insuranceExpiry || null,
        notes,
      };
      const res = editing
        ? await updateDroneAction(payload)
        : await createDroneAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      toast.success(editing ? "Dron güncellendi." : "Yeni dron eklendi.");
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Dron Düzenle" : "Yeni Dron Ekle"}</DialogTitle>
          <DialogDescription>
            Operasyonlar tamamlandıkça seçili dronun uçuş saati otomatik artar.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-[12px] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]"
            >
              {errorMsg}
            </div>
          ) : null}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Dron Adı *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Model *</label>
              <Input value={model} onChange={(e) => setModel(e.target.value)} required className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Seri No *</label>
              <Input value={serialNo} onChange={(e) => setSerialNo(e.target.value)} required className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Durum</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "ACTIVE" | "MAINTENANCE" | "RETIRED")}
                className={SELECT_CLS}
              >
                <option value="ACTIVE">Aktif</option>
                <option value="MAINTENANCE">Bakımda</option>
                <option value="RETIRED">Hizmet Dışı</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Toplam Uçuş Saati</label>
              <Input value={totalFlightHours} onChange={(e) => setTotalFlightHours(e.target.value)} inputMode="decimal" className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Sonraki Bakım Saati</label>
              <Input value={nextMaintenanceHours} onChange={(e) => setNextMaintenanceHours(e.target.value)} inputMode="decimal" className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Uyarı Eşiği (Kalan Saat)</label>
              <Input value={warnBefore} onChange={(e) => setWarnBefore(e.target.value)} inputMode="decimal" className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Pilot Belgesi Bitiş</label>
              <Input type="date" value={pilotLicenseExpiry} onChange={(e) => setPilotLicenseExpiry(e.target.value)} className="min-h-11" />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold">Sigorta / Ruhsat Bitiş</label>
              <Input type="date" value={insuranceExpiry} onChange={(e) => setInsuranceExpiry(e.target.value)} className="min-h-11" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Notlar</label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)} className="min-h-11">
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending} className="min-h-11 gap-2">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BatteryDialog(props: {
  open: boolean;
  editing: BatteryDTO | null;
  drones: DroneDTO[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  if (!props.open) return null;
  return <BatteryDialogInner {...props} />;
}

function BatteryDialogInner({
  editing,
  drones,
  onOpenChange,
  onSaved,
}: {
  editing: BatteryDTO | null;
  drones: DroneDTO[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [code, setCode] = useState(editing?.code ?? "");
  const [droneId, setDroneId] = useState(editing?.droneId ?? "");
  const [cycleCount, setCycleCount] = useState(String(editing?.cycleCount ?? 0));
  const [maxCycles, setMaxCycles] = useState(String(editing?.maxCycles ?? 300));
  const [healthPercent, setHealthPercent] = useState(String(editing?.healthPercent ?? 100));
  const [status, setStatus] = useState<"ACTIVE" | "MAINTENANCE" | "RETIRED">(
    editing?.status ?? "ACTIVE",
  );
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const payload = {
        ...(editing ? { id: editing.id } : {}),
        code,
        droneId: droneId || null,
        cycleCount,
        maxCycles,
        healthPercent,
        status,
        notes,
      };
      const res = editing
        ? await updateBatteryAction(payload)
        : await createBatteryAction(payload);
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      toast.success(editing ? "Batarya güncellendi." : "Yeni batarya eklendi.");
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Batarya Düzenle" : "Yeni Batarya Ekle"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMsg ? (
            <div role="alert" className="rounded-[12px] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]">
              {errorMsg}
            </div>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold">Batarya Kodu *</label>
              <Input value={code} onChange={(e) => setCode(e.target.value)} required className="min-h-11" placeholder="Örn. BAT-T40-01" />
            </div>
            <div className="col-span-2 space-y-1">
              <label className="text-xs font-semibold">Bağlı Dron</label>
              <select value={droneId} onChange={(e) => setDroneId(e.target.value)} className={SELECT_CLS}>
                <option value="">Atanmamış</option>
                {drones.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.serialNo})</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Döngü Sayısı</label>
              <Input type="number" min="0" value={cycleCount} onChange={(e) => setCycleCount(e.target.value)} className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Maks. Döngü</label>
              <Input type="number" min="10" value={maxCycles} onChange={(e) => setMaxCycles(e.target.value)} className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Sağlık (%)</label>
              <Input type="number" min="0" max="100" value={healthPercent} onChange={(e) => setHealthPercent(e.target.value)} className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Durum</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as "ACTIVE" | "MAINTENANCE" | "RETIRED")} className={SELECT_CLS}>
                <option value="ACTIVE">Aktif</option>
                <option value="MAINTENANCE">Bakımda</option>
                <option value="RETIRED">Hizmet Dışı</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Notlar</label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)} className="min-h-11">
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending} className="min-h-11">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MaintenanceDialog(props: {
  open: boolean;
  defaultDroneId?: string | null;
  drones: DroneDTO[];
  batteries: BatteryDTO[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  if (!props.open) return null;
  return <MaintenanceDialogInner {...props} />;
}

function MaintenanceDialogInner({
  defaultDroneId,
  drones,
  batteries,
  onOpenChange,
  onSaved,
}: {
  defaultDroneId?: string | null;
  drones: DroneDTO[];
  batteries: BatteryDTO[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [droneId, setDroneId] = useState(defaultDroneId ?? drones[0]?.id ?? "");
  const [batteryId, setBatteryId] = useState("");
  const [performedAt, setPerformedAt] = useState(() => getIstanbulTodayString());
  const [type, setType] = useState("Periyodik Bakım");
  const [nextMaintenanceHours, setNextMaintenanceHours] = useState("");
  const [cost, setCost] = useState("");
  const [description, setDescription] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createMaintenanceLogAction({
        droneId: droneId || null,
        batteryId: batteryId || null,
        performedAt,
        type,
        nextMaintenanceHours: nextMaintenanceHours.trim() || null,
        cost: cost.trim() || null,
        description,
        setDroneActive: true,
      });
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      toast.success("Bakım kaydı oluşturuldu.");
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Yeni Bakım Kaydı</DialogTitle>
          <DialogDescription>
            Bakım kaydı eklendiğinde seçili dronun son bakım tarihi güncellenir.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMsg ? (
            <div role="alert" className="rounded-[12px] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]">
              {errorMsg}
            </div>
          ) : null}
          <div className="space-y-1">
            <label className="text-xs font-semibold">Dron</label>
            <select value={droneId} onChange={(e) => setDroneId(e.target.value)} className={SELECT_CLS}>
              <option value="">Seçilmedi</option>
              {drones.map((d) => (
                <option key={d.id} value={d.id}>{d.name} ({d.totalFlightHours} sa)</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Batarya (Opsiyonel)</label>
            <select value={batteryId} onChange={(e) => setBatteryId(e.target.value)} className={SELECT_CLS}>
              <option value="">Seçilmedi</option>
              {batteries.map((b) => (
                <option key={b.id} value={b.id}>{b.code}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Bakım Tarihi *</label>
              <Input type="date" value={performedAt} onChange={(e) => setPerformedAt(e.target.value)} required className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Bakım Türü *</label>
              <Input value={type} onChange={(e) => setType(e.target.value)} required className="min-h-11" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Yeni Bakım Eşiği (sa)</label>
              <Input value={nextMaintenanceHours} onChange={(e) => setNextMaintenanceHours(e.target.value)} inputMode="decimal" placeholder="Örn. 200" className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Maliyet (₺)</label>
              <Input value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" placeholder="0.00" className="min-h-11 tabular-nums" />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Açıklama</label>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)} className="min-h-11">
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending} className="min-h-11">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
