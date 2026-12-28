import { z } from "zod";
import { Decimal } from "decimal.js";
import { trPhoneSchema } from "@/lib/validators/customer";

export const APPOINTMENT_TIME_SLOTS = ["MORNING", "NOON", "AFTERNOON"] as const;
export const APPOINTMENT_STATUSES = [
  "PENDING",
  "APPROVED",
  "COMPLETED",
  "CANCELLED",
] as const;

export const dateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tarih YYYY-AA-GG biçiminde olmalıdır.");

export const decareAmountSchema = z
  .string()
  .trim()
  .min(1, "Tahmini dönüm zorunludur.")
  .transform((val) => val.replace(",", "."))
  .refine((val) => {
    try {
      const d = new Decimal(val);
      return d.isFinite() && d.gt(0) && d.lte(100000);
    } catch {
      return false;
    }
  }, "Tahmini dönüm 0'dan büyük geçerli bir sayı olmalıdır.")
  .transform((val) =>
    new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2),
  );

export const createAdminAppointmentSchema = z.object({
  customerId: z.string().trim().min(1, "Müşteri seçimi zorunludur."),
  fieldId: z.string().trim().optional().default("").transform((v) => v || null),
  date: dateOnlySchema,
  timeSlot: z.enum(APPOINTMENT_TIME_SLOTS),
  estimatedDecare: decareAmountSchema,
  serviceType: z
    .string()
    .trim()
    .min(2, "Hizmet türü en az 2 karakter olmalıdır.")
    .max(100)
    .default("Dron İlaçlama"),
  preferredNote: z
    .string()
    .trim()
    .max(500, "Not en fazla 500 karakter olabilir.")
    .optional()
    .default("")
    .transform((v) => v || null),
  autoApprove: z.boolean().optional().default(true),
});

export const createPortalAppointmentSchema = z.object({
  organizationId: z.string().trim().min(1).optional(),
  fieldId: z.string().trim().min(1, "Tarla seçimi zorunludur."),
  date: dateOnlySchema,
  timeSlot: z.enum(APPOINTMENT_TIME_SLOTS),
  estimatedDecare: decareAmountSchema.optional(),
  serviceType: z
    .string()
    .trim()
    .min(2, "Hizmet türü en az 2 karakter olmalıdır.")
    .max(100)
    .default("Dron İlaçlama"),
  preferredNote: z
    .string()
    .trim()
    .max(500, "Not en fazla 500 karakter olabilir.")
    .optional()
    .default("")
    .transform((v) => v || null),
});

export const createPublicAppointmentSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(120),
  phone: trPhoneSchema,
  email: z
    .string()
    .trim()
    .max(160)
    .refine(
      (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Geçerli bir e-posta adresi girin.",
    )
    .optional()
    .default("")
    .transform((v) => (v === "" ? null : v.toLowerCase())),
  region: z
    .string()
    .trim()
    .min(2, "Bölge / ilçe bilgisi en az 2 karakter olmalıdır.")
    .max(120),
  estimatedDecare: decareAmountSchema,
  date: dateOnlySchema,
  timeSlot: z.enum(APPOINTMENT_TIME_SLOTS),
  serviceType: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .optional()
    .default("Dron İlaçlama"),
  preferredNote: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default("")
    .transform((v) => v || null),
  kvkkConsent: z
    .boolean()
    .refine((v) => v === true, "KVKK aydınlatma metnini onaylamanız gerekir."),
  website: z.string().optional().default(""), // Honeypot alanı
  turnstileToken: z.string().optional().default(""),
});

export const approveAppointmentSchema = z.object({
  id: z.string().trim().min(1),
});

export const rescheduleAppointmentSchema = z.object({
  id: z.string().trim().min(1),
  date: dateOnlySchema,
  timeSlot: z.enum(APPOINTMENT_TIME_SLOTS),
  preferredNote: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null)),
});

export const cancelAppointmentSchema = z.object({
  id: z.string().trim().min(1),
  cancelReason: z
    .string()
    .trim()
    .min(3, "İptal nedeni en az 3 karakter olmalıdır.")
    .max(400, "İptal nedeni en fazla 400 karakter olabilir."),
});

export const convertLeadToCustomerSchema = z.object({
  appointmentId: z.string().trim().min(1),
  region: z.string().trim().min(2).max(120).optional(),
});

export const createBlockedDateSchema = z.object({
  date: dateOnlySchema,
  reason: z
    .string()
    .trim()
    .min(2, "Kapalı gün nedeni en az 2 karakter olmalıdır.")
    .max(160),
});

export const deleteBlockedDateSchema = z.object({
  id: z.string().trim().min(1),
});

export const updateAppointmentSettingsSchema = z.object({
  dailyCapacity: z.coerce
    .number()
    .int()
    .min(1, "Günlük kapasite en az 1 olmalıdır.")
    .max(50, "Günlük kapasite en fazla 50 olabilir."),
  slotCapacity: z.coerce
    .number()
    .int()
    .min(1, "Dilim kapasitesi en az 1 olmalıdır.")
    .max(20, "Dilim kapasitesi en fazla 20 olabilir."),
  cancelCutoffHours: z.coerce
    .number()
    .int()
    .min(0, "İptal süresi 0 veya pozitif olmalıdır.")
    .max(168, "İptal süresi en fazla 168 saat (7 gün) olabilir."),
  closedDays: z
    .array(z.number().int().min(0).max(6))
    .max(6, "Tüm haftayı kapalı gün yapamazsınız."),
});
