import Decimal from "decimal.js";
import { z } from "zod";
import { PRICING_LIMITS } from "@/lib/pricing";
import {
  createDecimalStringSchema,
  createOptionalDecimalStringSchema,
  dateOnlyStringSchema,
  pricingModelSchema,
} from "@/lib/validators/pricing";

export const paymentDueTypeSchema = z.enum(
  ["FIXED", "AT_HARVEST", "ON_DELIVERY"],
  { message: "Ödeme vadesi türü geçersiz." },
);

export const chemicalSupplierSchema = z.enum(["BUSINESS", "CUSTOMER"], {
  message: "İlaç tedarik seçimi geçersiz.",
});

export const operationStatusSchema = z.enum(
  ["PLANNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
  { message: "Operasyon durumu geçersiz." },
);

const optionalDateSchema = z
  .string()
  .nullish()
  .transform((val) => (val && val.trim() ? val.trim() : null))
  .refine(
    (val) => val === null || dateOnlyStringSchema.safeParse(val).success,
    { message: "Geçerli bir tarih girin." },
  );

const optionalTextSchema = (maxLen: number, label: string) =>
  z
    .string()
    .nullish()
    .transform((val) => (val ? val.trim() : ""))
    .refine(
      (val) => val.length <= maxLen,
      `${label} en fazla ${maxLen} karakter olabilir.`,
    );

export const createOperationSchema = z
  .object({
    customerId: z.string().trim().min(1, "Müşteri seçimi zorunludur."),
    fieldId: z.string().trim().min(1, "Tarla seçimi zorunludur."),
    appointmentId: z
      .string()
      .nullish()
      .transform((val) => (val && val.trim() ? val.trim() : null)),
    operatorId: z.string().trim().min(1, "Operatör seçimi zorunludur."),
    operationDate: dateOnlyStringSchema,
    durationHours: createDecimalStringSchema({
      label: "Çalışma süresi (saat)",
      max: PRICING_LIMITS.MAX_DURATION_HOURS,
      allowZero: false,
    }),
    travelHours: createOptionalDecimalStringSchema({
      label: "Yol / hazırlık süresi (saat)",
      max: PRICING_LIMITS.MAX_TRAVEL_HOURS,
      allowZero: true,
    }),
    billableTravel: z.boolean().default(false),
    sprayedDecare: createDecimalStringSchema({
      label: "İlaçlanan dönüm",
      max: PRICING_LIMITS.MAX_DECARE,
      allowZero: false,
    }),
    pricingModel: pricingModelSchema,
    extraFee: createOptionalDecimalStringSchema({
      label: "Ekstra ücret",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }),
    extraFeeNote: optionalTextSchema(200, "Ekstra ücret açıklaması"),
    discount: createOptionalDecimalStringSchema({
      label: "İndirim",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }),
    dueType: paymentDueTypeSchema.default("ON_DELIVERY"),
    paymentDueDate: optionalDateSchema,
    chemicalSuppliedBy: chemicalSupplierSchema.default("BUSINESS"),
    notes: optionalTextSchema(1000, "Operasyon notu"),
  })
  .superRefine((data, ctx) => {
    if (data.dueType === "FIXED" && !data.paymentDueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["paymentDueDate"],
        message: "Sabit vade seçildiğinde ödeme vade tarihi zorunludur.",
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

export type CreateOperationInput = z.infer<typeof createOperationSchema>;

export const updateOperationAdminSchema = z
  .object({
    id: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
    operatorId: z.string().trim().min(1, "Operatör seçimi zorunludur."),
    operationDate: dateOnlyStringSchema,
    durationHours: createDecimalStringSchema({
      label: "Çalışma süresi (saat)",
      max: PRICING_LIMITS.MAX_DURATION_HOURS,
      allowZero: false,
    }),
    travelHours: createOptionalDecimalStringSchema({
      label: "Yol / hazırlık süresi (saat)",
      max: PRICING_LIMITS.MAX_TRAVEL_HOURS,
      allowZero: true,
    }),
    billableTravel: z.boolean().default(false),
    sprayedDecare: createDecimalStringSchema({
      label: "İlaçlanan dönüm",
      max: PRICING_LIMITS.MAX_DECARE,
      allowZero: false,
    }),
    pricingModel: pricingModelSchema,
    extraFee: createOptionalDecimalStringSchema({
      label: "Ekstra ücret",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }),
    extraFeeNote: optionalTextSchema(200, "Ekstra ücret açıklaması"),
    discount: createOptionalDecimalStringSchema({
      label: "İndirim",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }),
    dueType: paymentDueTypeSchema,
    paymentDueDate: optionalDateSchema,
    chemicalSuppliedBy: chemicalSupplierSchema,
    notes: optionalTextSchema(1000, "Operasyon notu"),
  })
  .superRefine((data, ctx) => {
    if (data.dueType === "FIXED" && !data.paymentDueDate) {
      ctx.addIssue({
        code: "custom",
        path: ["paymentDueDate"],
        message: "Sabit vade seçildiğinde ödeme vade tarihi zorunludur.",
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

export type UpdateOperationAdminInput = z.infer<
  typeof updateOperationAdminSchema
>;

export const operatorUpdateOperationSchema = z.object({
  id: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
  durationHours: createDecimalStringSchema({
    label: "Çalışma süresi (saat)",
    max: PRICING_LIMITS.MAX_DURATION_HOURS,
    allowZero: false,
  }),
  travelHours: createOptionalDecimalStringSchema({
    label: "Yol / hazırlık süresi (saat)",
    max: PRICING_LIMITS.MAX_TRAVEL_HOURS,
    allowZero: true,
  }),
  sprayedDecare: createDecimalStringSchema({
    label: "İlaçlanan dönüm",
    max: PRICING_LIMITS.MAX_DECARE,
    allowZero: false,
  }),
  notes: optionalTextSchema(1000, "Operasyon notu"),
});

export type OperatorUpdateOperationInput = z.infer<
  typeof operatorUpdateOperationSchema
>;

export const startOperationSchema = z.object({
  id: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
});

export const completeOperationSchema = z.object({
  id: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
});

export const cancelOperationSchema = z.object({
  id: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
  cancelReason: z
    .string()
    .trim()
    .min(3, "İptal nedeni en az 3 karakter olmalıdır.")
    .max(400, "İptal nedeni en fazla 400 karakter olabilir."),
});
