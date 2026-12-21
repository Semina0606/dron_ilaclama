"use client";

import { Plus, Trash2 } from "lucide-react";
import { WeatherInlinePreview } from "@/components/weather/weather-inline-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface ChemicalUsageRow {
  chemicalStockId: string;
  quantity: string;
}

export interface OperationFleetWeatherSectionProps {
  fieldId: string;
  operationDate: string;
  isEditing: boolean;
  droneId: string;
  onDroneIdChange: (val: string) => void;
  drones: Array<{ id: string; name: string; model: string; serialNo: string }>;
  weatherWindKmh: string;
  onWeatherWindChange: (val: string) => void;
  weatherTempC: string;
  onWeatherTempChange: (val: string) => void;
  chemicalStocks: Array<{
    id: string;
    name: string;
    unitLabel: string;
    currentQuantity: string;
  }>;
  chemicalUsages: ChemicalUsageRow[];
  onChemicalUsagesChange: (rows: ChemicalUsageRow[]) => void;
  selectClassName: string;
}

export function OperationFleetWeatherSection({
  fieldId,
  operationDate,
  isEditing,
  droneId,
  onDroneIdChange,
  drones,
  weatherWindKmh,
  onWeatherWindChange,
  weatherTempC,
  onWeatherTempChange,
  chemicalStocks,
  chemicalUsages,
  onChemicalUsagesChange,
  selectClassName,
}: OperationFleetWeatherSectionProps) {
  function addChemicalRow() {
    const first = chemicalStocks[0];
    if (!first) return;
    onChemicalUsagesChange([
      ...chemicalUsages,
      { chemicalStockId: first.id, quantity: "" },
    ]);
  }

  function updateChemicalRow(idx: number, patch: Partial<ChemicalUsageRow>) {
    onChemicalUsagesChange(
      chemicalUsages.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    );
  }

  function removeChemicalRow(idx: number) {
    onChemicalUsagesChange(chemicalUsages.filter((_, i) => i !== idx));
  }

  return (
    <div className="space-y-3 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)]/35 p-3.5">
      <WeatherInlinePreview
        fieldId={fieldId || null}
        dateStr={operationDate}
        showChart={false}
        onWeatherLoaded={(snap) => {
          if (!weatherWindKmh) {
            onWeatherWindChange(snap.windKmh.toFixed(1));
          }
          if (!weatherTempC) {
            onWeatherTempChange(snap.tempC.toFixed(1));
          }
        }}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor="op-drone" className="text-xs font-semibold">
            Kullanılan Dron
          </label>
          <select
            id="op-drone"
            value={droneId}
            onChange={(e) => onDroneIdChange(e.target.value)}
            className={selectClassName}
          >
            <option value="">Seçilmedi</option>
            {drones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.model})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="op-wind" className="text-xs font-semibold">
            Rüzgâr Önerisi (km/s)
          </label>
          <Input
            id="op-wind"
            value={weatherWindKmh}
            onChange={(e) => onWeatherWindChange(e.target.value)}
            inputMode="decimal"
            placeholder="Örn. 8.5"
            className="min-h-11 tabular-nums"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="op-temp" className="text-xs font-semibold">
            Sıcaklık Önerisi (°C)
          </label>
          <Input
            id="op-temp"
            value={weatherTempC}
            onChange={(e) => onWeatherTempChange(e.target.value)}
            inputMode="decimal"
            placeholder="Örn. 22.0"
            className="min-h-11 tabular-nums"
          />
        </div>
      </div>

      {!isEditing && chemicalStocks.length > 0 ? (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[var(--text)]">
              İlaç Stok Kullanımı (aynı işlemde stoktan düşer)
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addChemicalRow}
              className="min-h-9 gap-1 text-xs"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>İlaç Ekle</span>
            </Button>
          </div>

          {chemicalUsages.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-2">
              <select
                value={row.chemicalStockId}
                onChange={(e) =>
                  updateChemicalRow(idx, { chemicalStockId: e.target.value })
                }
                aria-label="İlaç seçimi"
                className={`${selectClassName} col-span-7`}
              >
                {chemicalStocks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Mevcut: {s.currentQuantity} {s.unitLabel})
                  </option>
                ))}
              </select>
              <Input
                value={row.quantity}
                onChange={(e) =>
                  updateChemicalRow(idx, { quantity: e.target.value })
                }
                inputMode="decimal"
                placeholder="Miktar"
                aria-label="Kullanılan miktar"
                className="col-span-3 min-h-11 tabular-nums"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Satırı kaldır"
                onClick={() => removeChemicalRow(idx)}
                className="col-span-2 min-h-11 text-[var(--danger-ink)]"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
