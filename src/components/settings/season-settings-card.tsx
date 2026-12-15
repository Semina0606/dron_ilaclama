"use client";

import { useState, useTransition } from "react";
import { CalendarRange, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CropFollowUpTemplate } from "@/lib/day-plan-utils";
import { updateSeasonSettingsAction } from "@/server/actions/season-plan.actions";
import type { SeasonSettingsDTO } from "@/server/services/season-followup.service";

export function SeasonSettingsCard({
  initialSettings,
}: {
  initialSettings: SeasonSettingsDTO;
}) {
  const [seasonStartDate, setSeasonStartDate] = useState(
    initialSettings.seasonStartDate ?? "",
  );
  const [seasonEndDate, setSeasonEndDate] = useState(
    initialSettings.seasonEndDate ?? "",
  );
  const [dailyMaxHours, setDailyMaxHours] = useState(
    initialSettings.dailyMaxHours,
  );
  const [templates, setTemplates] = useState<CropFollowUpTemplate[]>(
    initialSettings.followUpCropTemplates,
  );
  const [newCrop, setNewCrop] = useState("");
  const [newDays, setNewDays] = useState("15");
  const [isPending, startTransition] = useTransition();

  function handleAddTemplate() {
    const crop = newCrop.trim();
    const days = Number.parseInt(newDays, 10);
    if (!crop || !Number.isFinite(days) || days < 1 || days > 365) {
      toast.error("Geçerli bir ürün adı ve 1–365 arası gün değeri girin.");
      return;
    }
    setTemplates((prev) => [
      ...prev.filter(
        (t) =>
          t.cropType.toLocaleLowerCase("tr-TR") !==
          crop.toLocaleLowerCase("tr-TR"),
      ),
      { cropType: crop, days },
    ]);
    setNewCrop("");
    setNewDays("15");
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await updateSeasonSettingsAction({
        seasonStartDate: seasonStartDate || null,
        seasonEndDate: seasonEndDate || null,
        dailyMaxHours,
        followUpCropTemplates: templates,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      toast.success("Sezon ve tekrar ilaçlama ayarları kaydedildi.");
    });
  }

  return (
    <section className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow)]">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="inline-flex size-10 items-center justify-center rounded-[12px] bg-[var(--primary-soft)] text-[var(--primary-ink)]">
          <CalendarRange className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-bold text-[var(--text)]">
            Sezon, Kapasite & Tekrar İlaçlama Şablonları
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Sezon tarih aralığını, günlük çalışma saati sınırını ve ürün bazlı
            tekrar ilaçlama gün önerilerini belirleyin.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="season-start" className="text-xs font-semibold">
              Sezon Başlangıcı
            </label>
            <Input
              id="season-start"
              type="date"
              value={seasonStartDate}
              onChange={(e) => setSeasonStartDate(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="season-end" className="text-xs font-semibold">
              Sezon Bitişi
            </label>
            <Input
              id="season-end"
              type="date"
              value={seasonEndDate}
              onChange={(e) => setSeasonEndDate(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="daily-max-hours" className="text-xs font-semibold">
              Günlük Azami Saat (Rota Uyarısı)
            </label>
            <Input
              id="daily-max-hours"
              inputMode="decimal"
              value={dailyMaxHours}
              onChange={(e) => setDailyMaxHours(e.target.value)}
              placeholder="8.00"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-[14px] border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
          <p className="text-xs font-bold text-[var(--text)]">
            Ürün Bazlı Tekrar İlaçlama Şablonları (varsayılan boş)
          </p>
          <div className="flex flex-wrap gap-2">
            <Input
              className="min-w-[160px] flex-1 bg-[var(--surface)]"
              placeholder="Ürün (ör: Buğday, Ayçiçeği)"
              value={newCrop}
              onChange={(e) => setNewCrop(e.target.value)}
            />
            <Input
              className="w-28 bg-[var(--surface)]"
              inputMode="numeric"
              placeholder="Gün"
              value={newDays}
              onChange={(e) => setNewDays(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={handleAddTemplate}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Şablon Ekle</span>
            </Button>
          </div>

          {templates.length > 0 ? (
            <ul className="space-y-1.5 pt-1">
              {templates.map((t) => (
                <li
                  key={t.cropType}
                  className="flex items-center justify-between rounded-[10px] bg-[var(--surface)] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-[var(--text)]">
                    {t.cropType} ·{" "}
                    <span className="tabular-nums text-[var(--primary-ink)]">
                      {t.days} gün sonra
                    </span>
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`${t.cropType} şablonunu sil`}
                    onClick={() =>
                      setTemplates((prev) =>
                        prev.filter((item) => item.cropType !== t.cropType),
                      )
                    }
                  >
                    <Trash2 className="size-4 text-[var(--danger)]" aria-hidden="true" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">
              Henüz ürün şablonu tanımlanmadı. İsterseniz ürün adına göre varsayılan
              tekrar ilaçlama süresi ekleyebilirsiniz.
            </p>
          )}
        </div>

        <div className="flex justify-end">
          <Button type="submit" className="min-h-11" disabled={isPending}>
            {isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            <span>Sezon Ayarlarını Kaydet</span>
          </Button>
        </div>
      </form>
    </section>
  );
}
