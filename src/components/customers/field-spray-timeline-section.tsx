"use client";

import { useState } from "react";
import { Calendar, Clock, FileText, Info, Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTR, formatDecareTR } from "@/lib/date";
import type { FieldSprayHistoryDTO } from "@/server/services/spray-log.service";

export function FieldSprayTimelineSection({
  histories,
}: {
  histories: FieldSprayHistoryDTO[];
}) {
  const [selectedFieldId, setSelectedFieldId] = useState(
    histories[0]?.fieldId ?? "",
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  if (histories.length === 0) {
    return null;
  }

  const active =
    histories.find((h) => h.fieldId === selectedFieldId) ?? histories[0];
  if (!active) return null;

  const filteredItems = active.items.filter((item) => {
    if (dateFrom && item.operationDate < dateFrom) return false;
    if (dateTo && item.operationDate > dateTo) return false;
    return true;
  });

  const pdfParams = new URLSearchParams();
  if (dateFrom) pdfParams.set("dateFrom", dateFrom);
  if (dateTo) pdfParams.set("dateTo", dateTo);
  const pdfHref = `/api/pdf/fields/${active.fieldId}/spray-logs${pdfParams.toString() ? `?${pdfParams.toString()}` : ""}`;

  return (
    <section className="space-y-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[var(--text)]">
            Tarla İlaçlama Geçmişi & Kayıt Raporu
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Zaman çizelgesini inceleyin ve tarih aralığına göre PDF İlaçlama Kayıt
            Raporu alın.
          </p>
        </div>

        <a
          href={pdfHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-hover)]"
        >
          <FileText className="size-4" aria-hidden="true" />
          <span>PDF İlaçlama Kayıt Raporu</span>
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {histories.map((h) => (
          <Button
            key={h.fieldId}
            type="button"
            size="sm"
            variant={h.fieldId === active.fieldId ? "default" : "outline"}
            onClick={() => setSelectedFieldId(h.fieldId)}
          >
            <Sprout className="size-3.5" aria-hidden="true" />
            <span>
              {h.fieldName} ({h.items.length})
            </span>
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <Input
          type="date"
          aria-label="Rapor başlangıç tarihi"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <Input
          type="date"
          aria-label="Rapor bitiş tarihi"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
        />
      </div>

      {active.preHarvestAlert ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-[12px] border border-[var(--border)] bg-[var(--accent-soft)] px-3.5 py-2.5 text-xs font-semibold text-[var(--accent-ink)]"
        >
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Hasat Öncesi Bekleme Bilgisi: {active.preHarvestAlert.productName}{" "}
            uygulaması ({formatDateTR(active.preHarvestAlert.sprayedDate)}) için
            girilen {active.preHarvestAlert.preHarvestDays} günlük süre{" "}
            {formatDateTR(active.preHarvestAlert.safeAfterDate)} tarihinde doluyor (
            {active.preHarvestAlert.remainingDays} gün kaldı). Bilgilendirme
            amaçlıdır.
          </span>
        </div>
      ) : null}

      {filteredItems.length === 0 ? (
        <div className="flex items-center gap-2 rounded-[12px] border border-dashed border-[var(--border)] p-4 text-xs text-[var(--text-muted)]">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          <span>Seçili tarla ve tarih aralığında ilaçlama kaydı bulunmuyor.</span>
        </div>
      ) : (
        <ol className="space-y-3 border-l-2 border-[var(--border)] pl-4">
          {filteredItems.map((item) => (
            <li key={item.id} className="relative space-y-1">
              <span
                aria-hidden="true"
                className="absolute -left-[22px] top-1.5 size-2.5 rounded-full bg-[var(--primary)]"
              />
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                <Calendar className="size-3.5" aria-hidden="true" />
                <span className="font-semibold tabular-nums text-[var(--text)]">
                  {formatDateTR(item.operationDate)}
                </span>
                <span>· {formatDecareTR(item.sprayedDecare)} dönüm</span>
                <span>· Operatör: {item.operatorName}</span>
              </div>
              <p className="text-sm font-bold text-[var(--text)]">
                {item.productName}
                {item.registrationNo ? ` (${item.registrationNo})` : ""}
              </p>
              <p className="text-xs tabular-nums text-[var(--text-muted)]">
                Doz: {item.dosePerDecare}/da · Su: {item.waterPerDecare} L/da
                {item.targetPest ? ` · Hedef: ${item.targetPest}` : ""}
                {item.windKmh ? ` · Rüzgâr: ${item.windKmh} km/sa` : ""}
                {item.tempC ? ` · Sıcaklık: ${item.tempC} °C` : ""}
                {item.preHarvestDays !== null
                  ? ` · Bekleme: ${item.preHarvestDays} gün`
                  : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
