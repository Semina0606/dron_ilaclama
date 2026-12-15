"use client";

import { useEffect, useState, useTransition } from "react";
import { ClipboardList, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { BottomSheet } from "@/components/shared/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTR } from "@/lib/date";
import {
  createSprayLogAction,
  deleteSprayLogAction,
  getOperationSprayLogsAction,
} from "@/server/actions/spray-log.actions";
import type { OperationDTO } from "@/server/services/operation-types";
import type { SprayLogDTO } from "@/server/services/spray-log.service";

export interface SprayLogSheetProps {
  operation: OperationDTO | null;
  onOpenChange: (open: boolean) => void;
}

export function SprayLogSheet({ operation, onOpenChange }: SprayLogSheetProps) {
  if (!operation) return null;
  return (
    <SprayLogSheetInner
      key={operation.id}
      operation={operation}
      onOpenChange={onOpenChange}
    />
  );
}

function SprayLogSheetInner({
  operation,
  onOpenChange,
}: {
  operation: OperationDTO;
  onOpenChange: (open: boolean) => void;
}) {
  const [logs, setLogs] = useState<SprayLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [productName, setProductName] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [dosePerDecare, setDosePerDecare] = useState("");
  const [waterPerDecare, setWaterPerDecare] = useState("");
  const [targetPest, setTargetPest] = useState("");
  const [windKmh, setWindKmh] = useState(operation.weatherWindKmh ?? "");
  const [tempC, setTempC] = useState(operation.weatherTempC ?? "");
  const [preHarvestDays, setPreHarvestDays] = useState("");
  const [isSaving, startSaving] = useTransition();

  useEffect(() => {
    let active = true;
    void getOperationSprayLogsAction({ operationId: operation.id }).then((res) => {
      if (!active) return;
      setLoading(false);
      setLogs(res.ok ? res.data : []);
    });
    return () => {
      active = false;
    };
  }, [operation.id]);

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    startSaving(async () => {
      const res = await createSprayLogAction({
        operationId: operation.id,
        productName,
        registrationNo: registrationNo || undefined,
        dosePerDecare,
        waterPerDecare,
        targetPest: targetPest || undefined,
        windKmh: windKmh || null,
        tempC: tempC || null,
        preHarvestDays: preHarvestDays.trim() || null,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setLogs((prev) => [res.data, ...prev]);
      setProductName("");
      setRegistrationNo("");
      setDosePerDecare("");
      setWaterPerDecare("");
      setTargetPest("");
      setPreHarvestDays("");
      toast.success("İlaçlama kaydı eklendi.");
    });
  }

  function handleDelete(id: string) {
    startSaving(async () => {
      const res = await deleteSprayLogAction({ id, operationId: operation.id });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setLogs((prev) => prev.filter((item) => item.id !== id));
      toast.success("Kayıt silindi.");
    });
  }

  return (
    <BottomSheet
      open
      onOpenChange={(next) => !isSaving && onOpenChange(next)}
      title="İlaçlama Kayıt Defteri"
      description={`${operation.customerName} · ${operation.fieldName} (${formatDateTR(operation.operationDate)})`}
    >
      <div className="space-y-4">
        {operation.status !== "CANCELLED" ? (
          <form
            onSubmit={handleAdd}
            className="grid grid-cols-1 gap-2.5 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5 sm:grid-cols-2"
          >
            <Input
              className="min-h-11 bg-[var(--surface)]"
              placeholder="Ürün adı *"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
            />
            <Input
              className="min-h-11 bg-[var(--surface)]"
              placeholder="Ruhsat no (opsiyonel)"
              value={registrationNo}
              onChange={(e) => setRegistrationNo(e.target.value)}
            />
            <Input
              className="min-h-11 bg-[var(--surface)]"
              inputMode="decimal"
              placeholder="Doz / dönüm *"
              value={dosePerDecare}
              onChange={(e) => setDosePerDecare(e.target.value)}
            />
            <Input
              className="min-h-11 bg-[var(--surface)]"
              inputMode="decimal"
              placeholder="Su L / dönüm *"
              value={waterPerDecare}
              onChange={(e) => setWaterPerDecare(e.target.value)}
            />
            <Input
              className="min-h-11 bg-[var(--surface)]"
              placeholder="Hedef zararlı / hastalık"
              value={targetPest}
              onChange={(e) => setTargetPest(e.target.value)}
            />
            <Input
              className="min-h-11 bg-[var(--surface)]"
              inputMode="numeric"
              placeholder="Hasat öncesi bekleme (gün)"
              value={preHarvestDays}
              onChange={(e) => setPreHarvestDays(e.target.value)}
            />
            <Input
              className="min-h-11 bg-[var(--surface)]"
              inputMode="decimal"
              placeholder="Rüzgâr (km/sa)"
              value={windKmh}
              onChange={(e) => setWindKmh(e.target.value)}
            />
            <Input
              className="min-h-11 bg-[var(--surface)]"
              inputMode="decimal"
              placeholder="Sıcaklık (°C)"
              value={tempC}
              onChange={(e) => setTempC(e.target.value)}
            />
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit" className="min-h-11" disabled={isSaving}>
                {isSaving ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="size-4" aria-hidden="true" />
                )}
                <span>Kayıt Ekle</span>
              </Button>
            </div>
          </form>
        ) : null}

        {loading ? (
          <p className="text-sm text-[var(--text-muted)]">Kayıtlar yükleniyor...</p>
        ) : logs.length === 0 ? (
          <div className="flex items-center gap-2 rounded-[12px] border border-dashed border-[var(--border)] p-4 text-sm text-[var(--text-muted)]">
            <ClipboardList className="size-4 shrink-0" aria-hidden="true" />
            <span>Bu operasyon için henüz ilaçlama kaydı girilmemiş.</span>
          </div>
        ) : (
          <ul className="space-y-2">
            {logs.map((log) => (
              <li
                key={log.id}
                className="flex items-start justify-between gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-[var(--text)]">
                    {log.productName}
                    {log.registrationNo ? (
                      <span className="ml-1.5 font-normal text-[var(--text-muted)]">
                        (Ruhsat: {log.registrationNo})
                      </span>
                    ) : null}
                  </p>
                  <p className="tabular-nums text-[var(--text-muted)]">
                    Doz: {log.dosePerDecare}/da · Su: {log.waterPerDecare} L/da
                    {log.targetPest ? ` · Hedef: ${log.targetPest}` : ""}
                  </p>
                  <p className="tabular-nums text-[var(--text-muted)]">
                    {log.windKmh ? `Rüzgâr: ${log.windKmh} km/sa` : "Rüzgâr: —"} ·{" "}
                    {log.tempC ? `Sıcaklık: ${log.tempC} °C` : "Sıcaklık: —"} ·{" "}
                    {log.preHarvestDays !== null
                      ? `Bekleme: ${log.preHarvestDays} gün`
                      : "Bekleme: —"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isSaving}
                  aria-label="İlaçlama kaydını sil"
                  onClick={() => handleDelete(log.id)}
                >
                  <Trash2 className="size-4 text-[var(--danger)]" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </BottomSheet>
  );
}
