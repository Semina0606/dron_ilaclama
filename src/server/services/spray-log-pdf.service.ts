import { db } from "@/lib/db";
import { formatDateTR, getIstanbulTodayString } from "@/lib/date";
import { formatPhoneTR } from "@/lib/format";
import type { SessionUser } from "@/server/dal/guards";
import { getDefaultLogoDataUri } from "@/server/pdf/pdf-shared";
import type { FieldSprayLogPdfModel } from "@/server/pdf/spray-log-pdf";
import { getOrCreateBusinessProfile } from "@/server/services/business-profile.service";
import { getFieldSprayHistory } from "@/server/services/spray-log.service";

export async function getFieldSprayLogReportPdfData(params: {
  fieldId: string;
  actor: SessionUser;
  dateFrom?: string;
  dateTo?: string;
}): Promise<FieldSprayLogPdfModel> {
  const [profile, history] = await Promise.all([
    getOrCreateBusinessProfile(),
    getFieldSprayHistory(params.fieldId, params.actor, {
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
    }),
  ]);

  const customer = await db.customer.findFirst({
    where: { id: history.customerId, deletedAt: null },
    select: { phone: true },
  });

  const dateRangeLabel =
    params.dateFrom && params.dateTo
      ? `${formatDateTR(params.dateFrom)} – ${formatDateTR(params.dateTo)}`
      : params.dateFrom
        ? `${formatDateTR(params.dateFrom)} sonrası`
        : params.dateTo
          ? `${formatDateTR(params.dateTo)} öncesi`
          : `Tüm Kayıtlar (${formatDateTR(getIstanbulTodayString())})`;

  const generatedAt = new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());

  return {
    business: {
      companyName: profile.companyName || "DROTAR Dron İlaçlama",
      phone: profile.phone ? formatPhoneTR(profile.phone) : "",
      address: profile.address,
      iban: profile.iban,
      logoDataUri: getDefaultLogoDataUri(),
    },
    generatedAt,
    fieldId: history.fieldId,
    fieldName: history.fieldName,
    cropType: history.cropType,
    areaDecare: history.areaDecare,
    customerName: history.customerName,
    customerPhone: customer?.phone ? formatPhoneTR(customer.phone) : "",
    dateRangeLabel,
    rows: history.items.map((item) => ({
      operationDate: item.operationDate,
      productName: item.productName,
      registrationNo: item.registrationNo,
      dosePerDecare: item.dosePerDecare,
      waterPerDecare: item.waterPerDecare,
      targetPest: item.targetPest,
      windKmh: item.windKmh,
      tempC: item.tempC,
      preHarvestDays: item.preHarvestDays,
      operatorName: item.operatorName,
    })),
  };
}
