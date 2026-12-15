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
import {
  createChemicalStockAction,
  createStockMovementAction,
  updateChemicalStockAction,
} from "@/server/actions/inventory.actions";
import type { ChemicalStockDTO } from "@/server/services/stock.service";

const SELECT_CLS =
  "min-h-11 w-full rounded-[12px] border border-[var(--control-border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]";

export function ChemicalStockDialog(props: {
  open: boolean;
  editing: ChemicalStockDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  if (!props.open) return null;
  return <ChemicalStockDialogInner {...props} />;
}

function ChemicalStockDialogInner({
  editing,
  onOpenChange,
  onSaved,
}: {
  editing: ChemicalStockDTO | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [unit, setUnit] = useState<"LITER" | "KILOGRAM">(editing?.unit ?? "LITER");
  const [initialQuantity, setInitialQuantity] = useState("0");
  const [criticalThreshold, setCriticalThreshold] = useState(
    editing?.criticalThreshold ?? "10",
  );
  const [unitCost, setUnitCost] = useState(editing?.unitCost ?? "0.00");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = editing
        ? await updateChemicalStockAction({
            id: editing.id,
            name,
            unit,
            criticalThreshold,
            unitCost,
            notes,
          })
        : await createChemicalStockAction({
            name,
            unit,
            initialQuantity,
            criticalThreshold,
            unitCost,
            notes,
          });
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      toast.success(editing ? "İlaç kartı güncellendi." : "Yeni ilaç stoğu eklendi.");
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? "İlaç Stok Kartını Düzenle" : "Yeni İlaç Stoku Ekle"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMsg ? (
            <div role="alert" className="rounded-[12px] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]">
              {errorMsg}
            </div>
          ) : null}
          <div className="space-y-1">
            <label className="text-xs font-semibold">İlaç / Ürün Adı *</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required className="min-h-11" placeholder="Örn. Herbisit A" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Birim</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value as "LITER" | "KILOGRAM")} className={SELECT_CLS}>
                <option value="LITER">Litre (L)</option>
                <option value="KILOGRAM">Kilogram (Kg)</option>
              </select>
            </div>
            {!editing ? (
              <div className="space-y-1">
                <label className="text-xs font-semibold">Başlangıç Miktarı</label>
                <Input value={initialQuantity} onChange={(e) => setInitialQuantity(e.target.value)} inputMode="decimal" className="min-h-11 tabular-nums" />
              </div>
            ) : null}
            <div className="space-y-1">
              <label className="text-xs font-semibold">Kritik Uyarı Eşiği</label>
              <Input value={criticalThreshold} onChange={(e) => setCriticalThreshold(e.target.value)} inputMode="decimal" className="min-h-11 tabular-nums" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Birim Maliyet (₺)</label>
              <Input value={unitCost} onChange={(e) => setUnitCost(e.target.value)} inputMode="decimal" className="min-h-11 tabular-nums" />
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

export function StockMovementDialog(props: {
  open: boolean;
  defaultStockId?: string | null;
  stocks: ChemicalStockDTO[];
  isAdmin: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  if (!props.open) return null;
  return <StockMovementDialogInner {...props} />;
}

function StockMovementDialogInner({
  defaultStockId,
  stocks,
  isAdmin,
  onOpenChange,
  onSaved,
}: {
  defaultStockId?: string | null;
  stocks: ChemicalStockDTO[];
  isAdmin: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [chemicalStockId, setChemicalStockId] = useState(
    defaultStockId ?? stocks[0]?.id ?? "",
  );
  const [type, setType] = useState<"IN" | "OUT" | "ADJUST">("IN");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createStockMovementAction({
        chemicalStockId,
        type,
        quantity,
        reason,
      });
      if (!res.ok) {
        setErrorMsg(res.error.message);
        toast.error(res.error.message);
        return;
      }
      toast.success(
        `${res.data.chemicalName} stoku güncellendi (Yeni bakiye: ${res.data.balanceAfter}).`,
      );
      onOpenChange(false);
      onSaved();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !isPending && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Stok Hareketi Kaydet</DialogTitle>
          <DialogDescription>
            Stok hiçbir koşulda sıfırın altına düşemez; tüm hareketler izlenir.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMsg ? (
            <div role="alert" className="rounded-[12px] bg-[var(--danger-soft)] px-3 py-2 text-xs font-medium text-[var(--danger-ink)]">
              {errorMsg}
            </div>
          ) : null}
          <div className="space-y-1">
            <label className="text-xs font-semibold">İlaç *</label>
            <select value={chemicalStockId} onChange={(e) => setChemicalStockId(e.target.value)} className={SELECT_CLS}>
              {stocks.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (Mevcut: {s.currentQuantity} {s.unitLabel})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold">Hareket Türü</label>
              <select value={type} onChange={(e) => setType(e.target.value as "IN" | "OUT" | "ADJUST")} className={SELECT_CLS}>
                <option value="IN">Giriş (+)</option>
                <option value="OUT">Çıkış (−)</option>
                {isAdmin ? <option value="ADJUST">Sayım Düzeltme (±)</option> : null}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold">Miktar *</label>
              <Input
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                inputMode="decimal"
                placeholder={type === "ADJUST" ? "Örn. -2.5 veya 5" : "Örn. 10"}
                required
                className="min-h-11 tabular-nums"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold">Neden / Açıklama *</label>
            <Input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Örn. Tedarikçi alımı, depo sayımı"
              required
              className="min-h-11"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={isPending} onClick={() => onOpenChange(false)} className="min-h-11">
              Vazgeç
            </Button>
            <Button type="submit" disabled={isPending} className="min-h-11">
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              <span>Hareketi Kaydet</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
