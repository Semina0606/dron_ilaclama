import { z } from "zod";
import { Decimal } from "decimal.js";
import { normalizePhoneTR } from "@/lib/format";

export const CUSTOMER_TAGS = ["VIP", "Peşin", "Geç Öder"] as const;
export type CustomerTag = (typeof CUSTOMER_TAGS)[number];

export const trPhoneSchema = z
  .string()
  .trim()
  .min(10, "Telefon numarası zorunludur.")
  .refine(
    (val) => normalizePhoneTR(val) !== null,
    "Geçerli bir Türkiye cep telefonu girin (örn. 0 532 123 45 67).",
  )
  .transform((val) => normalizePhoneTR(val)!);

const optionalEmailSchema = z
  .string()
  .trim()
  .max(160, "E-posta en fazla 160 karakter olabilir.")
  .refine(
    (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    "Geçerli bir e-posta adresi girin.",
  )
  .transform((val) => (val === "" ? null : val.toLowerCase()));

export const customerTagSchema = z.enum(CUSTOMER_TAGS);

export const createCustomerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(120, "Ad soyad en fazla 120 karakter olabilir."),
  phone: trPhoneSchema,
  email: optionalEmailSchema.optional().default(null),
  region: z
    .string()
    .trim()
    .min(2, "Bölge / ilçe bilgisi en az 2 karakter olmalıdır.")
    .max(120, "Bölge en fazla 120 karakter olabilir."),
  tags: z.array(customerTagSchema).max(3).optional().default([]),
  notes: z
    .string()
    .trim()
    .max(1000, "Notlar en fazla 1000 karakter olabilir.")
    .optional()
    .default(""),
  reminderOptOut: z.boolean().optional().default(false),
  kvkkConsent: z
    .boolean()
    .refine(
      (val) => val === true,
      "KVKK aydınlatma onayı işaretlenmeden müşteri kaydı oluşturulamaz.",
    ),
});

export const updateCustomerSchema = z.object({
  id: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
  fullName: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(120, "Ad soyad en fazla 120 karakter olabilir."),
  phone: trPhoneSchema,
  email: optionalEmailSchema.optional().default(null),
  region: z
    .string()
    .trim()
    .min(2, "Bölge / ilçe bilgisi en az 2 karakter olmalıdır.")
    .max(120, "Bölge en fazla 120 karakter olabilir."),
  tags: z.array(customerTagSchema).max(3).optional().default([]),
  notes: z
    .string()
    .trim()
    .max(1000, "Notlar en fazla 1000 karakter olabilir.")
    .optional()
    .default(""),
  reminderOptOut: z.boolean().optional().default(false),
  kvkkConsent: z.boolean().optional(),
});

export const deleteCustomerSchema = z.object({
  id: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
});

export const anonymizeCustomerSchema = z.object({
  id: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
  reason: z
    .string()
    .trim()
    .min(5, "KVKK anonimleştirme nedeni en az 5 karakter olmalıdır.")
    .max(300, "Neden en fazla 300 karakter olabilir."),
});

const decareStringSchema = z
  .string()
  .trim()
  .min(1, "Dönüm alanı zorunludur.")
  .transform((val) => val.replace(",", "."))
  .refine((val) => {
    try {
      const d = new Decimal(val);
      return d.isFinite() && d.gt(0) && d.lte(100000);
    } catch {
      return false;
    }
  }, "Dönüm değeri 0'dan büyük ve geçerli bir sayı olmalıdır (örn. 45,50).")
  .transform((val) => new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2));

const optionalCoordSchema = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .optional()
    .default("")
    .transform((val) => val.replace(",", "."))
    .refine((val) => {
      if (val === "") return true;
      const num = Number(val);
      return Number.isFinite(num) && num >= min && num <= max;
    }, `${label} ${min} ile ${max} arasında olmalıdır.`)
    .transform((val) => (val === "" ? null : Number(val).toFixed(6)));

export const createFieldSchema = z.object({
  customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
  name: z
    .string()
    .trim()
    .min(2, "Tarla adı en az 2 karakter olmalıdır.")
    .max(120, "Tarla adı en fazla 120 karakter olabilir."),
  areaDecare: decareStringSchema,
  cropType: z
    .string()
    .trim()
    .min(2, "Ürün türü en az 2 karakter olmalıdır.")
    .max(80, "Ürün türü en fazla 80 karakter olabilir."),
  locationText: z
    .string()
    .trim()
    .max(240, "Konum metni en fazla 240 karakter olabilir.")
    .optional()
    .default(""),
  lat: optionalCoordSchema(-90, 90, "Enlem"),
  lng: optionalCoordSchema(-180, 180, "Boylam"),
  sensitiveNeighborNote: z
    .string()
    .trim()
    .max(400, "Hassas komşu notu en fazla 400 karakter olabilir.")
    .optional()
    .default("")
    .transform((val) => (val === "" ? null : val)),
});

export const updateFieldSchema = createFieldSchema.extend({
  id: z.string().trim().min(1, "Tarla kimliği zorunludur."),
});

export const deleteFieldSchema = z.object({
  id: z.string().trim().min(1, "Tarla kimliği zorunludur."),
  customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
});

export const inviteCustomerPortalSchema = z.object({
  customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
  email: z
    .string()
    .trim()
    .email("Geçerli bir e-posta adresi girin.")
    .max(160)
    .transform((val) => val.toLowerCase()),
});

export const acceptPortalInviteSchema = z.object({
  token: z.string().trim().min(20, "Davet bağlantısı geçersiz."),
  password: z
    .string()
    .min(10, "Şifre en az 10 karakter olmalıdır.")
    .max(128, "Şifre en fazla 128 karakter olabilir."),
  passwordConfirm: z.string(),
}).refine((data) => data.password === data.passwordConfirm, {
  path: ["passwordConfirm"],
  message: "Şifreler eşleşmiyor.",
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
export type CreateFieldInput = z.infer<typeof createFieldSchema>;
export type UpdateFieldInput = z.infer<typeof updateFieldSchema>;
