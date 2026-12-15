import Decimal from "decimal.js";
import { z } from "zod";
import { normalizePhoneTR } from "@/lib/format";
import { PRICING_LIMITS } from "@/lib/pricing";
import {
  createDecimalStringSchema,
  createOptionalDecimalStringSchema,
  dateOnlyStringSchema,
  pricingModelSchema,
} from "@/lib/validators/pricing";
import {
  chemicalSupplierSchema,
  paymentDueTypeSchema,
} from "@/lib/validators/operation";

export const quoteStatusSchema = z.enum(
  ["DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED"],
  { message: "Teklif durumu geçersiz." },
);

const optionalText = (maxLen: number, label: string) =>
  z
    .string()
    .nullish()
    .transform((val) => (val ? val.trim() : ""))
    .refine(
      (val) => val.length <= maxLen,
      `${label} en fazla ${maxLen} karakter olabilir.`,
    );

export const createQuoteSchema = z
  .object({
    customerId: z
      .string()
      .nullish()
      .transform((val) => (val && val.trim() ? val.trim() : null)),
    fieldId: z
      .string()
      .nullish()
      .transform((val) => (val && val.trim() ? val.trim() : null)),
    leadName: optionalText(120, "Potansiyel müşteri adı"),
    leadPhone: z
      .string()
      .nullish()
      .transform((val) => (val ? val.trim() : ""))
      .refine((val) => !val || normalizePhoneTR(val) !== null, {
        message: "Geçerli bir Türkiye cep telefonu girin (0 5xx xxx xx xx).",
      })
      .transform((val) => (val ? normalizePhoneTR(val) : null)),
    pricingModel: pricingModelSchema,
    estimatedDecare: createDecimalStringSchema({
      label: "Tahmini dönüm",
      max: PRICING_LIMITS.MAX_DECARE,
      allowZero: true,
    }),
    estimatedDurationHours: createDecimalStringSchema({
      label: "Tahmini süre (saat)",
      max: PRICING_LIMITS.MAX_DURATION_HOURS,
      allowZero: true,
    }),
    estimatedTravelHours: createOptionalDecimalStringSchema({
      label: "Tahmini yol süresi (saat)",
      max: PRICING_LIMITS.MAX_TRAVEL_HOURS,
      allowZero: true,
    }),
    billableTravel: z.boolean().default(false),
    extraFee: createOptionalDecimalStringSchema({
      label: "Ekstra ücret",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }),
    extraFeeNote: optionalText(200, "Ekstra ücret açıklaması"),
    discount: createOptionalDecimalStringSchema({
      label: "İndirim",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }),
    validUntil: dateOnlyStringSchema,
    notes: optionalText(1000, "Teklif notu"),
  })
  .superRefine((data, ctx) => {
    if (!data.customerId && !data.leadName) {
      ctx.addIssue({
        code: "custom",
        path: ["leadName"],
        message: "Kayıtlı müşteri seçin veya potansiyel müşteri adı girin.",
      });
    }
    if (
      (data.pricingModel === "PER_DECARE" || data.pricingModel === "HYBRID") &&
      new Decimal(data.estimatedDecare).lte(0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["estimatedDecare"],
        message: "Bu fiyat modelinde tahmini dönüm 0'dan büyük olmalıdır.",
      });
    }
    if (
      (data.pricingModel === "HOURLY" || data.pricingModel === "HYBRID") &&
      new Decimal(data.estimatedDurationHours).lte(0)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["estimatedDurationHours"],
        message: "Bu fiyat modelinde tahmini süre 0'dan büyük olmalıdır.",
      });
    }
    if (data.extraFee && new Decimal(data.extraFee).gt(0) && !data.extraFeeNote) {
      ctx.addIssue({
        code: "custom",
        path: ["extraFeeNote"],
        message: "Ekstra ücret girildiğinde açıklama yazılmalıdır.",
      });
    }
  });

export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;

export const updateQuoteStatusSchema = z.object({
  id: z.string().trim().min(1, "Teklif kimliği zorunludur."),
  status: quoteStatusSchema,
});

export const convertQuoteToOperationSchema = z
  .object({
    quoteId: z.string().trim().min(1, "Teklif kimliği zorunludur."),
    customerId: z.string().trim().min(1, "Müşteri seçimi zorunludur."),
    fieldId: z.string().trim().min(1, "Tarla seçimi zorunludur."),
    operatorId: z.string().trim().min(1, "Operatör seçimi zorunludur."),
    operationDate: dateOnlyStringSchema,
    createAppointment: z.boolean().default(false),
    timeSlot: z.enum(["MORNING", "NOON", "AFTERNOON"]).default("MORNING"),
    dueType: paymentDueTypeSchema.default("ON_DELIVERY"),
    paymentDueDate: z
      .string()
      .nullish()
      .transform((val) => (val && val.trim() ? val.trim() : null))
      .refine(
        (val) => val === null || dateOnlyStringSchema.safeParse(val).success,
        { message: "Geçerli bir vade tarihi girin." },
      ),
    chemicalSuppliedBy: chemicalSupplierSchema.default("BUSINESS"),
    notes: optionalText(1000, "Operasyon notu"),
  })
  .superRefine((data, ctx) => {
    if (data.dueType === "FIXED" && !data.paymentDueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["paymentDueDate"],
        message: "Sabit vade seçildiğinde vade tarihi zorunludur.",
      });
    }
  });

export type ConvertQuoteToOperationInput = z.infer<
  typeof convertQuoteToOperationSchema
>;
