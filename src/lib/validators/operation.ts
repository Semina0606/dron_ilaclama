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

const optionalDroneIdSchema = z
  .string()
  .nullish()
  .transform((val) => (val && val.trim() ? val.trim() : null));

const optionalWeatherDecimalSchema = (label: string, min: number, max: number) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return null;
      if (typeof val === "number") return String(val);
      if (typeof val === "string") return val.trim().replace(",", ".");
      return val;
    },
    z
      .string()
      .refine((v) => {
        try {
          const d = new Decimal(v);
          return d.isFinite() && d.greaterThanOrEqualTo(min) && d.lessThanOrEqualTo(max);
        } catch {
          return false;
        }
      }, `${label} geçerli bir değer olmalıdır.`)
      .transform((v) => new Decimal(v).toFixed(2, Decimal.ROUND_HALF_UP))
      .nullable(),
  );

const chemicalUsageItemSchema = z.object({
  chemicalStockId: z.string().trim().min(1, "İlaç seçimi zorunludur."),
  quantity: z
    .preprocess(
      (val) =>
        typeof val === "number"
          ? String(val)
          : typeof val === "string"
            ? val.trim().replace(",", ".")
            : "",
      z.string().min(1, "İlaç miktarı zorunludur."),
    )
    .refine((v) => {
      try {
        const d = new Decimal(v);
        return d.isFinite() && d.greaterThan(0) && d.lessThanOrEqualTo(100000);
      } catch {
        return false;
      }
    }, "İlaç miktarı sıfırdan büyük geçerli bir sayı olmalıdır.")
    .transform((v) => new Decimal(v).toFixed(3, Decimal.ROUND_HALF_UP)),
});

export const createOperationSchema = z
  .object({
    customerId: z.string().trim().min(1, "Müşteri seçimi zorunludur."),
    fieldId: z.string().trim().min(1, "Tarla seçimi zorunludur."),
    appointmentId: z
      .string()
      .nullish()
      .transform((val) => (val && val.trim() ? val.trim() : null)),
    operatorId: z.string().trim().min(1, "Operatör seçimi zorunludur."),
    droneId: optionalDroneIdSchema.default(null),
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
    decareRateOverride: createOptionalDecimalStringSchema({
      label: "Özel dönüm ücreti",
      max: PRICING_LIMITS.MAX_RATE,
      allowZero: true,
    }).default(null),
    hourlyRateOverride: createOptionalDecimalStringSchema({
      label: "Özel saatlik ücret",
      max: PRICING_LIMITS.MAX_RATE,
      allowZero: true,
    }).default(null),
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
    totalAmountOverride: createOptionalDecimalStringSchema({
      label: "Genel toplam",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }).default(null),
    dueType: paymentDueTypeSchema.default("ON_DELIVERY"),
    paymentDueDate: optionalDateSchema,
    chemicalSuppliedBy: chemicalSupplierSchema.default("BUSINESS"),
    weatherWindKmh: optionalWeatherDecimalSchema("Rüzgâr hızı", 0, 200).default(null),
    weatherTempC: optionalWeatherDecimalSchema("Sıcaklık", -40, 70).default(null),
    chemicalUsages: z.array(chemicalUsageItemSchema).max(20).optional().default([]),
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
    droneId: optionalDroneIdSchema.default(null),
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
    decareRateOverride: createOptionalDecimalStringSchema({
      label: "Özel dönüm ücreti",
      max: PRICING_LIMITS.MAX_RATE,
      allowZero: true,
    }).default(null),
    hourlyRateOverride: createOptionalDecimalStringSchema({
      label: "Özel saatlik ücret",
      max: PRICING_LIMITS.MAX_RATE,
      allowZero: true,
    }).default(null),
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
    totalAmountOverride: createOptionalDecimalStringSchema({
      label: "Genel toplam",
      max: PRICING_LIMITS.MAX_EXTRA_FEE,
      allowZero: true,
    }).default(null),
    dueType: paymentDueTypeSchema,
    paymentDueDate: optionalDateSchema,
    chemicalSuppliedBy: chemicalSupplierSchema,
    weatherWindKmh: optionalWeatherDecimalSchema("Rüzgâr hızı", 0, 200).default(null),
    weatherTempC: optionalWeatherDecimalSchema("Sıcaklık", -40, 70).default(null),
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

export const updateOperationTotalSchema = z.object({
  id: z.string().trim().min(1, "Operasyon kimliği zorunludur."),
  totalAmount: createDecimalStringSchema({
    label: "Genel toplam",
    max: PRICING_LIMITS.MAX_EXTRA_FEE,
    allowZero: true,
  }),
  reason: optionalTextSchema(300, "Değişiklik açıklaması"),
});

export type UpdateOperationTotalInput = z.infer<
  typeof updateOperationTotalSchema
>;
