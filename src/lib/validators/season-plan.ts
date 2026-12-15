import { z } from "zod";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_RE = /^\d+([.,]\d{1,2})?$/;

const optionalDateStr = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => (typeof v === "string" ? v.trim() : ""))
  .refine(
    (v) => v === "" || ISO_DATE_RE.test(v),
    "Tarih YYYY-AA-GG biçiminde olmalıdır.",
  )
  .transform((v) => (v === "" ? null : v));

export const cropFollowUpTemplateItemSchema = z.object({
  cropType: z
    .string()
    .trim()
    .min(1, "Ürün adı boş olamaz.")
    .max(60, "Ürün adı en fazla 60 karakter olabilir."),
  days: z
    .number()
    .int("Gün tam sayı olmalıdır.")
    .min(1, "En az 1 gün olmalıdır.")
    .max(365, "En fazla 365 gün olabilir."),
});

export const updateSeasonSettingsSchema = z
  .object({
    seasonStartDate: optionalDateStr,
    seasonEndDate: optionalDateStr,
    dailyMaxHours: z
      .string()
      .trim()
      .refine((v) => DECIMAL_RE.test(v), "Günlük azami saat geçerli bir sayı olmalıdır.")
      .transform((v) => v.replace(",", "."))
      .refine((v) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 1 && n <= 24;
      }, "Günlük azami saat 1 ile 24 arasında olmalıdır."),
    followUpCropTemplates: z
      .array(cropFollowUpTemplateItemSchema)
      .max(50, "En fazla 50 ürün şablonu tanımlanabilir."),
  })
  .refine(
    (data) =>
      !data.seasonStartDate ||
      !data.seasonEndDate ||
      data.seasonStartDate <= data.seasonEndDate,
    {
      message: "Sezon başlangıç tarihi bitiş tarihinden sonra olamaz.",
      path: ["seasonEndDate"],
    },
  );

export const createFollowUpSchema = z.object({
  fieldId: z.string().trim().min(1, "Tarla seçimi zorunludur."),
  operationId: z.string().trim().optional().nullable(),
  dueDate: z
    .string()
    .trim()
    .regex(ISO_DATE_RE, "Takip tarihi YYYY-AA-GG biçiminde olmalıdır."),
  reason: z
    .string()
    .trim()
    .min(3, "Takip nedeni en az 3 karakter olmalıdır.")
    .max(200, "Takip nedeni en fazla 200 karakter olabilir."),
  notes: z
    .string()
    .trim()
    .max(500, "Not en fazla 500 karakter olabilir.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateFollowUpStatusSchema = z.object({
  id: z.string().trim().min(1, "Takip kimliği zorunludur."),
  status: z.enum(["OPEN", "DONE", "DISMISSED"]),
});

export const sendFollowUpMessageSchema = z.object({
  id: z.string().trim().min(1, "Takip kimliği zorunludur."),
  channel: z.enum(["SMS", "EMAIL", "WHATSAPP_LINK"]),
});

export const saveDayPlanStopSchema = z
  .object({
    appointmentId: z.string().trim().min(1).optional().nullable(),
    operationId: z.string().trim().min(1).optional().nullable(),
    sortOrder: z.number().int().min(0).max(500),
    estimatedHours: z
      .union([z.string(), z.null(), z.undefined()])
      .transform((v) => (typeof v === "string" ? v.trim() : ""))
      .refine(
        (v) => v === "" || DECIMAL_RE.test(v),
        "Tahmini saat geçerli bir sayı olmalıdır.",
      )
      .transform((v) => (v === "" ? null : v.replace(",", "."))),
    notes: z
      .string()
      .trim()
      .max(300)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine(
    (s) => Boolean(s.appointmentId || s.operationId),
    "Her durak bir randevu veya operasyona bağlı olmalıdır.",
  );

export const saveDayPlanSchema = z.object({
  date: z
    .string()
    .trim()
    .regex(ISO_DATE_RE, "Plan tarihi YYYY-AA-GG biçiminde olmalıdır."),
  operatorId: z.string().trim().min(1, "Operatör seçimi zorunludur."),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  stops: z.array(saveDayPlanStopSchema).max(60),
});

export type UpdateSeasonSettingsInput = z.infer<typeof updateSeasonSettingsSchema>;
export type CreateFollowUpInput = z.infer<typeof createFollowUpSchema>;
export type SaveDayPlanInput = z.infer<typeof saveDayPlanSchema>;
