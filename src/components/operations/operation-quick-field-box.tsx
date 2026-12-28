"use client";

import { useState, useTransition, type KeyboardEvent } from "react";
import { Loader2, MapPinPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createFieldAction } from "@/server/actions/customer.actions";

export interface QuickCreatedField {
  id: string;
  name: string;
  areaDecare: string;
  cropType: string;
}

interface OperationQuickFieldBoxProps {
  customerId: string;
  customerName: string;
  canClose: boolean;
  onClose: () => void;
  onCreated: (field: QuickCreatedField) => void;
}

export function OperationQuickFieldBox({
  customerId,
  customerName,
  canClose,
  onClose,
  onCreated,
}: OperationQuickFieldBoxProps) {
  const [name, setName] = useState("");
  const [areaDecare, setAreaDecare] = useState("");
  const [cropType, setCropType] = useState("");
  const [locationText, setLocationText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submitField() {
    if (isPending) return;
    setError(null);

    startTransition(async () => {
      const res = await createFieldAction({
        customerId,
        name,
        areaDecare,
        cropType,
        locationText,
      });

      if (!res.ok) {
        setError(res.error.message);
        toast.error(res.error.message);
        return;
      }

      setName("");
      setAreaDecare("");
      setCropType("");
      setLocationText("");
      toast.success("Tarla eklendi ve operasyona seçildi.");
      onCreated(res.data);
    });
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      submitField();
    }
  }

  return (
    <div className="space-y-2.5 rounded-[var(--radius-input)] border border-[var(--primary)]/40 bg-[var(--surface-2)] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-ink)]">
          <MapPinPlus className="size-4" aria-hidden="true" />
          <span>{customerName} için Hızlı Tarla Ekle</span>
        </span>
        {canClose ? (
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="inline-flex size-7 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]"
            aria-label="Hızlı tarla formunu kapat"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {!canClose ? (
        <p className="text-xs text-[var(--text-muted)]">
          Bu müşteriye kayıtlı tarla bulunmuyor. Aşağıdan tarlayı kaydettiğinizde otomatik seçilir.
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-lg bg-[var(--danger-soft)] px-2.5 py-1.5 text-xs font-medium text-[var(--danger-ink)]"
        >
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
        <Input
          placeholder="Tarla adı * (ör. Kuzey Tarla)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isPending}
          className="h-10 bg-[var(--surface)] text-xs sm:col-span-1"
        />
        <Input
          placeholder="Dönüm * (ör. 45,5)"
          inputMode="decimal"
          value={areaDecare}
          onChange={(e) => setAreaDecare(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isPending}
          className="h-10 bg-[var(--surface)] text-xs sm:col-span-1"
        />
        <Input
          placeholder="Ürün * (ör. Buğday)"
          value={cropType}
          onChange={(e) => setCropType(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isPending}
          className="h-10 bg-[var(--surface)] text-xs sm:col-span-1"
        />
        <Input
          placeholder="Konum / köy (opsiyonel)"
          value={locationText}
          onChange={(e) => setLocationText(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isPending}
          className="h-10 bg-[var(--surface)] text-xs sm:col-span-1"
        />
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          disabled={isPending}
          onClick={submitField}
          className="min-h-9 gap-1.5 rounded-xl px-3.5 text-xs"
        >
          {isPending ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <MapPinPlus className="size-3.5" aria-hidden="true" />
          )}
          <span>Tarlayı Ekle ve Seç</span>
        </Button>
      </div>
    </div>
  );
}
