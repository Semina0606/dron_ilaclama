import { diffDaysDateOnly } from "@/lib/finance-math";
import { ISTANBUL_TZ } from "@/lib/date";

export type NotificationChannelKey = "SMS" | "EMAIL" | "WHATSAPP_LINK";
export type NotificationStatusKey = "SENT" | "FAILED" | "SKIPPED";

export type MessageTemplateKeyType =
  | "PAYMENT_DUE_SOON"
  | "PAYMENT_DUE_TODAY"
  | "PAYMENT_OVERDUE"
  | "APPOINTMENT_APPROVED"
  | "APPOINTMENT_REMINDER"
  | "APPOINTMENT_POSTPONED_WEATHER"
  | "OPERATION_COMPLETED"
  | "FOLLOW_UP_SUGGESTION";

export const ALLOWED_TEMPLATE_VARIABLES = [
  "Ad",
  "Tarih",
  "Dönüm",
  "KalanTutar",
  "Vade",
  "Firma",
  "Telefon",
] as const;

export type AllowedTemplateVariable =
  (typeof ALLOWED_TEMPLATE_VARIABLES)[number];

export type TemplateVariableValues = Partial<
  Record<AllowedTemplateVariable, string>
>;

export interface MessageTemplateMeta {
  key: MessageTemplateKeyType;
  label: string;
  description: string;
  isPaymentTemplate: boolean;
  defaultSubject: string;
  defaultSmsBody: string;
  defaultEmailBody: string;
  defaultWhatsappBody: string;
}

export const MESSAGE_TEMPLATE_META: Record<
  MessageTemplateKeyType,
  MessageTemplateMeta
> = {
  PAYMENT_DUE_SOON: {
    key: "PAYMENT_DUE_SOON",
    label: "Vade Yaklaşıyor",
    description: "Vade tarihinden belirlenen gün önce gönderilen ödeme hatırlatması.",
    isPaymentTemplate: true,
    defaultSubject: "{Firma} — Ödeme Vadesi Hatırlatması ({Vade})",
    defaultSmsBody:
      "Sayın {Ad}, {Tarih} tarihli ilaçlama işleminize ait {KalanTutar} tutarındaki ödemenizin vadesi {Vade} tarihindedir. Bilgi: {Telefon} - {Firma}",
    defaultEmailBody:
      "Sayın {Ad},\n\n{Tarih} tarihli {Dönüm} dönüm ilaçlama işleminize ait {KalanTutar} kalan tutarın ödeme vadesi {Vade} tarihindedir.\n\nSorularınız için {Telefon} numarasından bize ulaşabilirsiniz.\n{Firma}",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, {Tarih} tarihli ilaçlama işleminize ait {KalanTutar} ödemenizin vadesi {Vade} tarihindedir. Bilgi için: {Telefon} ({Firma})",
  },
  PAYMENT_DUE_TODAY: {
    key: "PAYMENT_DUE_TODAY",
    label: "Vade Günü",
    description: "Ödeme vadesinin dolduğu gün gönderilen hatırlatma.",
    isPaymentTemplate: true,
    defaultSubject: "{Firma} — Bugün Ödeme Vade Günü",
    defaultSmsBody:
      "Sayın {Ad}, {KalanTutar} tutarındaki ödemenizin vadesi bugün ({Vade}) dolmaktadır. Ödemenizi yaptıysanız bu mesajı dikkate almayınız. {Firma} {Telefon}",
    defaultEmailBody:
      "Sayın {Ad},\n\n{Tarih} tarihli ilaçlama işleminize ait {KalanTutar} tutarındaki ödemenizin vadesi bugün ({Vade}) dolmaktadır.\n\nÖdemenizi gerçekleştirdiyseniz bu bildirimi dikkate almayınız.\nİletişim: {Telefon} — {Firma}",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, {KalanTutar} tutarındaki ödemenizin vadesi bugün ({Vade}) dolmaktadır. Ödemenizi yaptıysanız dikkate almayınız. ({Firma})",
  },
  PAYMENT_OVERDUE: {
    key: "PAYMENT_OVERDUE",
    label: "Gecikmiş Ödeme",
    description: "Vade tarihini geçen ödenmemiş alacaklar için hatırlatma.",
    isPaymentTemplate: true,
    defaultSubject: "{Firma} — Gecikmiş Ödeme Hatırlatması",
    defaultSmsBody:
      "Sayın {Ad}, {Vade} vadeli {KalanTutar} tutarındaki ödemeniz gecikmiştir. En kısa sürede dönüş yapmanızı rica ederiz. {Firma} {Telefon}",
    defaultEmailBody:
      "Sayın {Ad},\n\n{Tarih} tarihli işleminize ait {Vade} vadeli {KalanTutar} tutarındaki ödemenizin vadesi geçmiştir.\n\nÖdeme planı veya teyit için {Telefon} numarasından bizimle iletişime geçebilirsiniz.\n{Firma}",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, {Vade} vadeli {KalanTutar} tutarındaki ödemeniz gecikmiştir. Müsait olduğunuzda dönüş yapabilir misiniz? ({Firma})",
  },
  APPOINTMENT_APPROVED: {
    key: "APPOINTMENT_APPROVED",
    label: "Randevu Onaylandı",
    description: "Randevu talebi onaylandığında müşteriye gönderilir.",
    isPaymentTemplate: false,
    defaultSubject: "{Firma} — Randevunuz Onaylandı ({Tarih})",
    defaultSmsBody:
      "Sayın {Ad}, {Tarih} tarihli {Dönüm} dönüm dron ilaçlama randevunuz onaylanmıştır. Bilgi: {Telefon} - {Firma}",
    defaultEmailBody:
      "Sayın {Ad},\n\n{Tarih} tarihli {Dönüm} dönüm dron ilaçlama randevunuz onaylanmıştır.\n\nDeğişiklik veya bilgi için {Telefon} numarasından ulaşabilirsiniz.\n{Firma}",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, {Tarih} tarihli ({Dönüm} dönüm) dron ilaçlama randevunuz onaylanmıştır. ({Firma})",
  },
  APPOINTMENT_REMINDER: {
    key: "APPOINTMENT_REMINDER",
    label: "Randevu Hatırlatma",
    description: "Onaylı randevudan belirlenen gün önce otomatik gönderilir.",
    isPaymentTemplate: false,
    defaultSubject: "{Firma} — Yaklaşan Randevu Hatırlatması ({Tarih})",
    defaultSmsBody:
      "Sayın {Ad}, {Tarih} tarihindeki {Dönüm} dönüm dron ilaçlama randevunuzu hatırlatırız. Bilgi: {Telefon} - {Firma}",
    defaultEmailBody:
      "Sayın {Ad},\n\n{Tarih} tarihinde planlanan {Dönüm} dönüm dron ilaçlama randevunuzu hatırlatmak isteriz.\n\nHerhangi bir değişiklik için {Telefon} numarasından bize ulaşabilirsiniz.\n{Firma}",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, {Tarih} tarihindeki {Dönüm} dönüm dron ilaçlama randevunuzu hatırlatırız. ({Firma})",
  },
  APPOINTMENT_POSTPONED_WEATHER: {
    key: "APPOINTMENT_POSTPONED_WEATHER",
    label: "Hava Nedeniyle Erteleme",
    description: "Rüzgar veya yağış nedeniyle ertelenen randevular için.",
    isPaymentTemplate: false,
    defaultSubject: "{Firma} — Hava Koşulları Nedeniyle Randevu Güncellemesi",
    defaultSmsBody:
      "Sayın {Ad}, elverişsiz hava koşulları nedeniyle randevunuz {Tarih} tarihine güncellenmiştir. Bilgi: {Telefon} - {Firma}",
    defaultEmailBody:
      "Sayın {Ad},\n\nGüvenli ve etkili ilaçlama için elverişsiz hava koşulları nedeniyle randevunuz {Tarih} tarihine güncellenmiştir.\n\nBilgi için {Telefon} numarasından ulaşabilirsiniz.\n{Firma}",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, hava koşulları nedeniyle ilaçlama randevunuz {Tarih} tarihine güncellenmiştir. Bilgi: {Telefon} ({Firma})",
  },
  OPERATION_COMPLETED: {
    key: "OPERATION_COMPLETED",
    label: "Operasyon Tamamlandı",
    description: "İlaçlama operasyonu tamamlandığında bilgilendirme mesajı.",
    isPaymentTemplate: true,
    defaultSubject: "{Firma} — İlaçlama Operasyonu Tamamlandı ({Tarih})",
    defaultSmsBody:
      "Sayın {Ad}, {Tarih} tarihli {Dönüm} dönüm ilaçlama işleminiz tamamlandı. Tutar: {KalanTutar}, Vade: {Vade}. {Firma}",
    defaultEmailBody:
      "Sayın {Ad},\n\n{Tarih} tarihinde gerçekleştirilen {Dönüm} dönüm ilaçlama operasyonunuz tamamlanmıştır.\n\nToplam kalan tutar: {KalanTutar}\nÖdeme vadesi: {Vade}\n\nİyi hasatlar dileriz.\n{Firma} ({Telefon})",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, {Tarih} tarihli {Dönüm} dönüm ilaçlama işleminiz tamamlandı. Kalan tutar: {KalanTutar}, Vade: {Vade}. ({Firma})",
  },
  FOLLOW_UP_SUGGESTION: {
    key: "FOLLOW_UP_SUGGESTION",
    label: "Tekrar İlaçlama Önerisi",
    description: "Vadesi gelen sezon takip/yeniden ilaçlama için onaylı müşteri bilgilendirmesi.",
    isPaymentTemplate: false,
    defaultSubject: "{Firma} — Tekrar İlaçlama Takip Önerisi ({Tarih})",
    defaultSmsBody:
      "Sayın {Ad}, tarlanızda {Tarih} dönemi tekrar ilaçlama zamanı yaklaştı. Randevu planlamak için {Telefon} üzerinden dönüş yapabilirsiniz. {Firma}",
    defaultEmailBody:
      "Sayın {Ad},\n\nÖnceki ilaçlama kaydınıza göre {Tarih} civarında tekrar ilaçlama takibi planlanmıştır.\n\nUygun gün için {Telefon} numarasından bizimle iletişime geçebilirsiniz.\n{Firma}",
    defaultWhatsappBody:
      "Merhaba Sayın {Ad}, tarlanız için {Tarih} dönemi tekrar ilaçlama zamanı geldi. Randevu planlamak ister misiniz? ({Firma})",
  },
};

export const MESSAGE_TEMPLATE_KEYS = Object.keys(
  MESSAGE_TEMPLATE_META,
) as MessageTemplateKeyType[];

const PLACEHOLDER_RE = /\{([^{}]+)\}/g;
const ALLOWED_VAR_SET = new Set<string>(ALLOWED_TEMPLATE_VARIABLES);

export function findUnknownTemplateVariables(text: string): string[] {
  const unknown = new Set<string>();
  let match: RegExpExecArray | null;
  const re = new RegExp(PLACEHOLDER_RE.source, "g");
  while ((match = re.exec(text)) !== null) {
    const varName = match[1]?.trim() ?? "";
    if (!ALLOWED_VAR_SET.has(varName)) {
      unknown.add(varName);
    }
  }
  return [...unknown];
}

export function renderMessageTemplate(
  template: string,
  values: TemplateVariableValues,
  options?: {
    paymentIban?: string | null;
    smsSignature?: string | null;
    includePaymentInfo?: boolean;
  },
): string {
  let rendered = template.replace(PLACEHOLDER_RE, (full, rawKey: string) => {
    const key = rawKey.trim() as AllowedTemplateVariable;
    if (!ALLOWED_VAR_SET.has(key)) {
      return full;
    }
    return values[key] ?? "";
  });

  const iban = options?.paymentIban?.trim();
  if (options?.includePaymentInfo && iban && !rendered.includes(iban)) {
    rendered = `${rendered.trim()}\nIBAN: ${iban}`;
  }

  const sig = options?.smsSignature?.trim();
  if (sig && !rendered.includes(sig)) {
    rendered = `${rendered.trim()} [${sig}]`;
  }

  return rendered.trim();
}

// GSM-7 temel ve genisletilmis karakter setleri
const GSM7_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM7_EXTENDED = "^{}\\[~]|€";
const GSM7_BASIC_SET = new Set<string>([...GSM7_BASIC]);
const GSM7_EXT_SET = new Set<string>([...GSM7_EXTENDED]);

export interface SmsMetrics {
  encoding: "GSM-7" | "UCS-2";
  charCount: number;
  segments: number;
  maxPerSegment: number;
  remainingInSegment: number;
  hasTurkishUnicode: boolean;
}

export function calculateSmsMetrics(text: string): SmsMetrics {
  let isUcs2 = false;
  let gsmUnits = 0;

  for (const ch of text) {
    if (GSM7_BASIC_SET.has(ch)) {
      gsmUnits += 1;
    } else if (GSM7_EXT_SET.has(ch)) {
      gsmUnits += 2;
    } else {
      isUcs2 = true;
      break;
    }
  }

  if (isUcs2) {
    const len = text.length;
    if (len === 0) {
      return {
        encoding: "UCS-2",
        charCount: 0,
        segments: 1,
        maxPerSegment: 70,
        remainingInSegment: 70,
        hasTurkishUnicode: true,
      };
    }
    const maxPerSegment = len <= 70 ? 70 : 67;
    const segments = len <= 70 ? 1 : Math.ceil(len / 67);
    const remainingInSegment = segments * maxPerSegment - len;
    return {
      encoding: "UCS-2",
      charCount: len,
      segments,
      maxPerSegment,
      remainingInSegment,
      hasTurkishUnicode: true,
    };
  }

  if (gsmUnits === 0) {
    return {
      encoding: "GSM-7",
      charCount: 0,
      segments: 1,
      maxPerSegment: 160,
      remainingInSegment: 160,
      hasTurkishUnicode: false,
    };
  }
  const maxPerSegment = gsmUnits <= 160 ? 160 : 153;
  const segments = gsmUnits <= 160 ? 1 : Math.ceil(gsmUnits / 153);
  const remainingInSegment = segments * maxPerSegment - gsmUnits;
  return {
    encoding: "GSM-7",
    charCount: gsmUnits,
    segments,
    maxPerSegment,
    remainingInSegment,
    hasTurkishUnicode: false,
  };
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("90")
    ? digits
    : digits.startsWith("0")
      ? `9${digits}`
      : digits.length === 10
        ? `90${digits}`
        : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function maskRecipient(
  channel: NotificationChannelKey,
  raw: string,
): string {
  const trimmed = raw.trim();
  if (!trimmed) return "***";
  if (channel === "EMAIL") {
    const [local, domain] = trimmed.split("@");
    if (!local || !domain) return "***";
    const head = local.slice(0, Math.min(2, local.length));
    return `${head}***@${domain}`;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 6) return "***";
  return `${digits.slice(0, 4)}***${digits.slice(-4)}`;
}

export function getIstanbulHour(now: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: ISTANBUL_TZ,
    hour: "2-digit",
    hour12: false,
  }).format(now);
  const parsed = Number.parseInt(hourStr, 10);
  return Number.isFinite(parsed) ? parsed % 24 : 0;
}

/**
 * quietHourStart..quietHourEnd (varsayilan 09:00..20:00 TR) icinde mesaj gonderimine izin verir.
 */
export function isWithinAllowedSendHours(
  now: Date,
  quietHourStart: number,
  quietHourEnd: number,
): boolean {
  const hour = getIstanbulHour(now);
  return hour >= quietHourStart && hour < quietHourEnd;
}

export interface ReminderWindowRules {
  paymentDaysBefore: number;
  paymentOnDueDay: boolean;
  paymentDaysAfter: number;
}

export function matchPaymentReminderTemplate(params: {
  dueType: "FIXED" | "AT_HARVEST" | "ON_DELIVERY";
  dueDate: string | null;
  remainingAmount: string;
  todayStr: string;
  rules: ReminderWindowRules;
}): "PAYMENT_DUE_SOON" | "PAYMENT_DUE_TODAY" | "PAYMENT_OVERDUE" | null {
  if (params.dueType === "AT_HARVEST" || !params.dueDate) {
    return null;
  }
  const rem = Number.parseFloat(params.remainingAmount);
  if (!Number.isFinite(rem) || rem <= 0) {
    return null;
  }

  // diff > 0 => vade gelecekte; diff === 0 => vade bugun; diff < 0 => gecikmis
  const daysUntilDue = diffDaysDateOnly(params.dueDate, params.todayStr);

  if (daysUntilDue > 0 && daysUntilDue === params.rules.paymentDaysBefore) {
    return "PAYMENT_DUE_SOON";
  }
  if (daysUntilDue === 0 && params.rules.paymentOnDueDay) {
    return "PAYMENT_DUE_TODAY";
  }
  if (
    daysUntilDue < 0 &&
    params.rules.paymentDaysAfter > 0 &&
    Math.abs(daysUntilDue) === params.rules.paymentDaysAfter
  ) {
    return "PAYMENT_OVERDUE";
  }
  return null;
}

export function isAppointmentInReminderWindow(params: {
  appointmentDate: string;
  status: string;
  todayStr: string;
  appointmentDaysBefore: number;
}): boolean {
  if (params.status !== "APPROVED") return false;
  if (params.appointmentDaysBefore <= 0) return false;
  const daysUntil = diffDaysDateOnly(params.appointmentDate, params.todayStr);
  return daysUntil === params.appointmentDaysBefore;
}

export function buildNotificationDedupeKey(
  kind: string,
  entityId: string,
  dateStr: string,
): string {
  return `${kind}:${entityId}:${dateStr}`;
}
