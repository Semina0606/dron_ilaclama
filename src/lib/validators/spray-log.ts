import { z } from "zod";

const DECIMAL_RE = /^\d+([.,]\d{1,3})?$/;
const TEMP_RE = /^-?\d+([.,]\d{1,2})?$/;

function normalizeDecimal(val: string): string {
  return val.trim().replace(",", ".");
}

const positiveDecimalField = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label} zorunludur.`)
    .refine((v) => DECIMAL_RE.test(v), `${label} geçerli bir sayı olmalıdır.`)
    .transform(normalizeDecimal)
    .refine((v) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 && n <= max;
    }, `${label} 0 ile ${max} arasında olmalıdır.`);

const optionalWindField = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (typeof v === "string" ? v.trim() : ""))
  .refine(
    (v) => v === "" || DECIMAL_RE.test(v),
    "Rüzgâr hızı geçerli bir sayı olmalıdır.",
  )
  .transform((v) => (v === "" ? null : normalizeDecimal(v)))
  .refine(
    (v) => v === null || (Number(v) >= 0 && Number(v) <= 150),
    "Rüzgâr hızı 0 ile 150 km/sa arasında olmalıdır.",
  );

const optionalTempField = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (typeof v === "string" ? v.trim() : ""))
  .refine(
    (v) => v === "" || TEMP_RE.test(v),
    "Sıcaklık geçerli bir sayı olmalıdır.",
  )
  .transform((v) => (v === "" ? null : normalizeDecimal(v)))
  .refine(
    (v) => v === null || (Number(v) >= -30 && Number(v) <= 65),
    "Sıcaklık -30 ile 65 °C arasında olmalıdır.",
  );

const optionalIntDaysField = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number.parseInt(String(v).trim(), 10);
    return Number.isFinite(n) ? n : Number.NaN;
  })
  .refine(
    (v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 365),
    "Hasat öncesi bekleme süresi 0 ile 365 gün arasında tam sayı olmalıdır.",
  );

export const sprayLogFieldsSchema = z.object({
  productName: z
    .string()
    .trim()
    .min(2, "Ürün adı en az 2 karakter olmalıdır.")
    .max(140, "Ürün adı en fazla 140 karakter olabilir."),
  registrationNo: z
    .string()
    .trim()
    .max(60, "Ruhsat no en fazla 60 karakter olabilir.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  dosePerDecare: positiveDecimalField("Dönüm başına doz", 10000),
  waterPerDecare: positiveDecimalField("Dönüm başına su miktarı", 10000),
  targetPest: z
    .string()
    .trim()
    .max(140, "Hedef zararlı/hastalık en fazla 140 karakter olabilir.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  windKmh: optionalWindField,
  tempC: optionalTempField,
  preHarvestDays: optionalIntDaysField,
  notes: z
    .string()
    .trim()
    .max(500, "Not en fazla 500 karakter olabilir.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const createSprayLogSchema = sprayLogFieldsSchema.extend({
  operationId: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
});

export const deleteSprayLogSchema = z.object({
  id: z.string().trim().min(1, "Kayıt kimliği zorunludur."),
  operationId: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
});

export const completeOperationWithLogSchema = z.object({
  id: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
  sprayLog: sprayLogFieldsSchema.optional().nullable(),
  followUpDays: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => {
      if (v === null || v === undefined || v === "") return null;
      const n = typeof v === "number" ? v : Number.parseInt(String(v).trim(), 10);
      return Number.isFinite(n) ? n : Number.NaN;
    })
    .refine(
      (v) => v === null || (Number.isInteger(v) && v >= 1 && v <= 365),
      "Tekrar ilaçlama takip süresi 1 ile 365 gün arasında olmalıdır.",
    ),
  followUpReason: z
    .string()
    .trim()
    .max(200, "Takip nedeni en fazla 200 karakter olabilir.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const operationPhotoTagSchema = z
  .enum(["BEFORE", "AFTER"])
  .optional()
  .nullable();

export const submitCustomerFeedbackSchema = z.object({
  operationId: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
  rating: z
    .number()
    .int("Puan 1 ile 5 arasında tam sayı olmalıdır.")
    .min(1, "En az 1 yıldız seçilmelidir.")
    .max(5, "En fazla 5 yıldız seçilebilir."),
  comment: z
    .string()
    .trim()
    .max(800, "Yorum en fazla 800 karakter olabilir.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export type CreateSprayLogInput = z.infer<typeof createSprayLogSchema>;
export type CompleteOperationWithLogInput = z.infer<
  typeof completeOperationWithLogSchema
>;
export type SubmitCustomerFeedbackInput = z.infer<
  typeof submitCustomerFeedbackSchema
>;
