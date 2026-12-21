import Decimal from "decimal.js";
import { z } from "zod";
import { parseDateOnly } from "@/lib/date";
import { PRICING_LIMITS } from "@/lib/pricing";

const DECIMAL_STR_RE = /^\d+(?:[.,]\d{1,2})?$/;

export function createDecimalStringSchema(options: {
  label: string;
  min?: string;
  max: string;
  allowZero?: boolean;
}) {
  const minVal = new Decimal(options.min ?? "0");
  const maxVal = new Decimal(options.max);
  const allowZero = options.allowZero ?? true;

  return z
    .string()
    .trim()
    .min(1, `${options.label} zorunludur.`)
    .regex(DECIMAL_STR_RE, `${options.label} en fazla 2 ondalıklı pozitif sayı olmalıdır.`)
    .transform((raw) => raw.replace(",", "."))
    .refine(
      (normalized) => {
        const d = new Decimal(normalized);
        if (!d.isFinite()) return false;
        if (allowZero ? d.lt(minVal) : d.lte(minVal)) return false;
        return d.lte(maxVal);
      },
      {
        message: allowZero
          ? `${options.label} ${minVal.toFixed(0)} ile ${maxVal.toFixed(0)} arasında olmalıdır.`
          : `${options.label} 0'dan büyük ve en fazla ${maxVal.toFixed(0)} olmalıdır.`,
      },
    )
    .transform((normalized) =>
      new Decimal(normalized)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        .toFixed(2),
    );
}

export function createOptionalDecimalStringSchema(options: {
  label: string;
  max: string;
  allowZero?: boolean;
}) {
  const base = createDecimalStringSchema({
    label: options.label,
    max: options.max,
    allowZero: options.allowZero ?? true,
  });

  return z
    .string()
    .nullish()
    .transform((val) => (val === undefined || val === null ? "" : val.trim()))
    .refine((val) => val === "" || base.safeParse(val).success, {
      message: `${options.label} geçerli bir sayı olmalıdır (0 - ${options.max}).`,
    })
    .transform((val) => {
      if (!val) return null;
      return base.parse(val);
    });
}

export const dateOnlyStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tarih YYYY-AA-GG biçiminde olmalıdır.")
  .refine(
    (val) => {
      try {
        parseDateOnly(val);
        return true;
      } catch {
        return false;
      }
    },
    { message: "Geçerli bir takvim tarihi girin." },
  );

export const vatModeSchema = z.enum(["INCLUDED", "EXCLUDED"], {
  message: "KDV modu geçersiz.",
});

export const pricingModelSchema = z.enum(["PER_DECARE", "HOURLY", "HYBRID"], {
  message: "Fiyatlandırma modeli geçersiz.",
});

export const updatePricingSettingsSchema = z.object({
  hourlyRate: createDecimalStringSchema({
    label: "Saatlik birim fiyat",
    max: PRICING_LIMITS.MAX_RATE,
    allowZero: true,
  }),
  decareRate: createDecimalStringSchema({
    label: "Dönüm birim fiyatı",
    max: PRICING_LIMITS.MAX_RATE,
    allowZero: true,
  }),
  vatRate: createDecimalStringSchema({
    label: "KDV oranı",
    max: PRICING_LIMITS.MAX_VAT_RATE,
    allowZero: true,
  }),
  vatMode: vatModeSchema,
});

export type UpdatePricingSettingsInput = z.infer<
  typeof updatePricingSettingsSchema
>;

export const createPriceOverrideSchema = z
  .object({
    customerId: z.string().trim().min(1, "Müşteri seçimi zorunludur."),
    hourlyRate: createOptionalDecimalStringSchema({
      label: "Özel saatlik fiyat",
      max: PRICING_LIMITS.MAX_RATE,
      allowZero: true,
    }),
    decareRate: createOptionalDecimalStringSchema({
      label: "Özel dönüm fiyatı",
      max: PRICING_LIMITS.MAX_RATE,
      allowZero: true,
    }),
    validFrom: dateOnlyStringSchema,
    validTo: z
      .string()
      .nullish()
      .transform((val) => (val && val.trim() ? val.trim() : null))
      .refine(
        (val) => val === null || dateOnlyStringSchema.safeParse(val).success,
        { message: "Bitiş tarihi geçersiz." },
      ),
    note: z
      .string()
      .nullish()
      .transform((val) => (val ? val.trim() : ""))
      .refine((val) => val.length <= 300, "Not en fazla 300 karakter olabilir."),
  })
  .superRefine((data, ctx) => {
    if (data.hourlyRate === null && data.decareRate === null) {
      ctx.addIssue({
        code: "custom",
        path: ["decareRate"],
        message: "En az bir özel birim fiyat (dönüm veya saat) girilmelidir.",
      });
    }
    if (data.validTo !== null && data.validTo < data.validFrom) {
      ctx.addIssue({
        code: "custom",
        path: ["validTo"],
        message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
      });
    }
  });

export type CreatePriceOverrideInput = z.infer<typeof createPriceOverrideSchema>;

export const deletePriceOverrideSchema = z.object({
  id: z.string().trim().min(1, "Kayıt kimliği zorunludur."),
  customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
});
