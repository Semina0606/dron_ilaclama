import { z } from "zod";
import Decimal from "decimal.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const optionalDateSchema = z.preprocess(
  (val) => (val === "" || val === null || val === undefined ? null : val),
  z.string().regex(DATE_RE, "Tarih YYYY-AA-GG biçiminde olmalıdır.").nullable(),
);

function decimalStringSchema(options: {
  label: string;
  min?: number;
  allowZero?: boolean;
  allowNegative?: boolean;
  maxDecimals?: number;
}) {
  return z
    .preprocess(
      (val) => {
        if (typeof val === "number") return String(val);
        if (typeof val === "string") return val.trim().replace(",", ".");
        return "";
      },
      z.string().min(1, `${options.label} zorunludur.`),
    )
    .refine((val) => {
      try {
        const d = new Decimal(val);
        if (!d.isFinite()) return false;
        if (!options.allowNegative && d.isNegative()) return false;
        if (!options.allowZero && !options.allowNegative && d.isZero()) return false;
        if (options.min !== undefined && d.lessThan(options.min)) return false;
        return true;
      } catch {
        return false;
      }
    }, `${options.label} geçerli bir sayı olmalıdır.`)
    .transform((val) =>
      new Decimal(val).toFixed(options.maxDecimals ?? 2, Decimal.ROUND_HALF_UP),
    );
}

const optionalDecimalSchema = (label: string, maxDecimals = 2) =>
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
          return d.isFinite() && d.greaterThanOrEqualTo(0);
        } catch {
          return false;
        }
      }, `${label} geçerli bir sayı olmalıdır.`)
      .transform((v) => new Decimal(v).toFixed(maxDecimals, Decimal.ROUND_HALF_UP))
      .nullable(),
  );

export const DRONE_STATUSES = ["ACTIVE", "MAINTENANCE", "RETIRED"] as const;
export const BATTERY_STATUSES = ["ACTIVE", "MAINTENANCE", "RETIRED"] as const;
export const CHEMICAL_UNITS = ["LITER", "KILOGRAM"] as const;
export const STOCK_MOVEMENT_TYPES = ["IN", "OUT", "ADJUST"] as const;

export const createDroneSchema = z.object({
  name: z.string().trim().min(2, "Dron adı en az 2 karakter olmalıdır.").max(80),
  model: z.string().trim().min(2, "Model adı en az 2 karakter olmalıdır.").max(80),
  serialNo: z.string().trim().min(2, "Seri numarası zorunludur.").max(80),
  totalFlightHours: decimalStringSchema({
    label: "Toplam uçuş saati",
    allowZero: true,
    maxDecimals: 2,
  }).default("0.00"),
  lastMaintenanceAt: optionalDateSchema.default(null),
  nextMaintenanceHours: decimalStringSchema({
    label: "Sonraki bakım saati",
    min: 1,
    allowZero: false,
    maxDecimals: 2,
  }).default("100.00"),
  maintenanceWarnBeforeHours: decimalStringSchema({
    label: "Bakım uyarı eşiği (saat)",
    allowZero: true,
    maxDecimals: 2,
  }).default("10.00"),
  status: z.enum(DRONE_STATUSES).default("ACTIVE"),
  pilotLicenseExpiry: optionalDateSchema.default(null),
  insuranceExpiry: optionalDateSchema.default(null),
  notes: z.string().trim().max(400).optional().default(""),
});

export const updateDroneSchema = createDroneSchema.extend({
  id: z.string().trim().min(1),
});

export const archiveEntitySchema = z.object({
  id: z.string().trim().min(1),
});

export const createBatterySchema = z.object({
  code: z.string().trim().min(2, "Batarya kodu zorunludur.").max(60),
  droneId: z
    .preprocess((v) => (v === "" ? null : v), z.string().trim().min(1).nullable())
    .default(null),
  cycleCount: z.coerce.number().int().min(0).max(5000).default(0),
  maxCycles: z.coerce.number().int().min(10).max(5000).default(300),
  healthPercent: z.coerce.number().int().min(0).max(100).default(100),
  status: z.enum(BATTERY_STATUSES).default("ACTIVE"),
  lastCheckedAt: optionalDateSchema.default(null),
  notes: z.string().trim().max(400).optional().default(""),
});

export const updateBatterySchema = createBatterySchema.extend({
  id: z.string().trim().min(1),
});

export const createMaintenanceLogSchema = z
  .object({
    droneId: z
      .preprocess((v) => (v === "" ? null : v), z.string().trim().min(1).nullable())
      .default(null),
    batteryId: z
      .preprocess((v) => (v === "" ? null : v), z.string().trim().min(1).nullable())
      .default(null),
    performedAt: z.string().regex(DATE_RE, "Bakım tarihi YYYY-AA-GG olmalıdır."),
    type: z.string().trim().min(2, "Bakım türü zorunludur.").max(80),
    nextMaintenanceHours: optionalDecimalSchema("Sonraki bakım saati", 2).default(
      null,
    ),
    cost: optionalDecimalSchema("Bakım maliyeti", 2).default(null),
    description: z.string().trim().max(500).default(""),
    setDroneActive: z.boolean().default(true),
  })
  .refine((data) => Boolean(data.droneId || data.batteryId), {
    path: ["droneId"],
    message: "Bakım kaydı için bir dron veya batarya seçilmelidir.",
  });

export const createChemicalStockSchema = z.object({
  name: z.string().trim().min(2, "İlaç adı en az 2 karakter olmalıdır.").max(100),
  unit: z.enum(CHEMICAL_UNITS).default("LITER"),
  initialQuantity: decimalStringSchema({
    label: "Başlangıç miktarı",
    allowZero: true,
    maxDecimals: 3,
  }).default("0.000"),
  criticalThreshold: decimalStringSchema({
    label: "Kritik eşik",
    allowZero: true,
    maxDecimals: 3,
  }).default("0.000"),
  unitCost: decimalStringSchema({
    label: "Birim maliyet",
    allowZero: true,
    maxDecimals: 2,
  }).default("0.00"),
  notes: z.string().trim().max(400).optional().default(""),
});

export const updateChemicalStockSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(2, "İlaç adı en az 2 karakter olmalıdır.").max(100),
  unit: z.enum(CHEMICAL_UNITS),
  criticalThreshold: decimalStringSchema({
    label: "Kritik eşik",
    allowZero: true,
    maxDecimals: 3,
  }),
  unitCost: decimalStringSchema({
    label: "Birim maliyet",
    allowZero: true,
    maxDecimals: 2,
  }),
  notes: z.string().trim().max(400).optional().default(""),
});

export const createStockMovementSchema = z
  .object({
    chemicalStockId: z.string().trim().min(1, "İlaç seçimi zorunludur."),
    type: z.enum(STOCK_MOVEMENT_TYPES),
    quantity: decimalStringSchema({
      label: "Miktar",
      allowZero: false,
      allowNegative: true,
      maxDecimals: 3,
    }),
    reason: z.string().trim().min(2, "Hareket nedeni zorunludur.").max(300),
  })
  .refine(
    (data) => {
      const d = new Decimal(data.quantity);
      if (d.isZero()) return false;
      if (data.type !== "ADJUST" && d.isNegative()) return false;
      return true;
    },
    {
      path: ["quantity"],
      message: "Giriş ve çıkış hareketlerinde miktar sıfırdan büyük olmalıdır.",
    },
  );

export type CreateDroneInput = z.infer<typeof createDroneSchema>;
export type UpdateDroneInput = z.infer<typeof updateDroneSchema>;
export type CreateBatteryInput = z.infer<typeof createBatterySchema>;
export type UpdateBatteryInput = z.infer<typeof updateBatterySchema>;
export type CreateMaintenanceLogInput = z.infer<typeof createMaintenanceLogSchema>;
export type CreateChemicalStockInput = z.infer<typeof createChemicalStockSchema>;
export type UpdateChemicalStockInput = z.infer<typeof updateChemicalStockSchema>;
export type CreateStockMovementInput = z.infer<typeof createStockMovementSchema>;
