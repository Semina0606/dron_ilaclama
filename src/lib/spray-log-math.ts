import { parseDateOnly, toDateOnlyString } from "@/lib/date";
import { diffDaysDateOnly } from "@/lib/finance-math";

export interface PreHarvestCandidate {
  operationDate: string; // YYYY-MM-DD
  productName: string;
  preHarvestDays: number | null;
}

export interface PreHarvestAlertDTO {
  fieldId: string;
  productName: string;
  sprayedDate: string;
  preHarvestDays: number;
  safeAfterDate: string;
  remainingDays: number;
}

export function addDaysDateOnly(dateStr: string, days: number): string {
  const base = parseDateOnly(dateStr);
  const next = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return toDateOnlyString(next);
}

/**
 * Bir tarladaki ilaçlama kayıtlarından, referans tarih (varsayılan bugün veya planlanan tarih)
 * itibarıyla hasat öncesi bekleme süresi henüz dolmamış en uzun beklemeyi döndürür.
 * Yalnızca bilgilendirme amaçlıdır; işlemi engellemez.
 */
export function computePreHarvestAlert(
  fieldId: string,
  candidates: readonly PreHarvestCandidate[],
  referenceDateStr: string,
): PreHarvestAlertDTO | null {
  let latestAlert: PreHarvestAlertDTO | null = null;

  for (const item of candidates) {
    if (!item.preHarvestDays || item.preHarvestDays <= 0) continue;
    const safeAfterDate = addDaysDateOnly(item.operationDate, item.preHarvestDays);
    const remainingDays = diffDaysDateOnly(safeAfterDate, referenceDateStr);
    if (remainingDays <= 0) continue;

    if (
      !latestAlert ||
      safeAfterDate.localeCompare(latestAlert.safeAfterDate) > 0
    ) {
      latestAlert = {
        fieldId,
        productName: item.productName,
        sprayedDate: item.operationDate,
        preHarvestDays: item.preHarvestDays,
        safeAfterDate,
        remainingDays,
      };
    }
  }

  return latestAlert;
}
