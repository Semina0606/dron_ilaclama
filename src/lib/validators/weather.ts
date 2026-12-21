import { z } from "zod";
import { TIME_SLOTS } from "@/lib/date";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const optionalCoordSchema = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => {
      if (val === "" || val === null || val === undefined) return null;
      const num = typeof val === "string" ? Number(val.replace(",", ".")) : Number(val);
      return Number.isFinite(num) ? num : val;
    },
    z
      .number({ message: `${label} geçerli bir sayı olmalıdır.` })
      .min(min, `${label} ${min} ile ${max} arasında olmalıdır.`)
      .max(max, `${label} ${min} ile ${max} arasında olmalıdır.`)
      .nullable(),
  );

export const updateWeatherSettingsSchema = z
  .object({
    weatherWindSafeMax: z.coerce
      .number()
      .min(2, "Uygun rüzgâr üst sınırı en az 2 km/s olmalıdır.")
      .max(40, "Uygun rüzgâr üst sınırı en fazla 40 km/s olabilir."),
    weatherWindCautionMax: z.coerce
      .number()
      .min(5, "Dikkatli uçuş üst sınırı en az 5 km/s olmalıdır.")
      .max(60, "Dikkatli uçuş üst sınırı en fazla 60 km/s olabilir."),
    weatherPrecipProbMax: z.coerce
      .number()
      .int("Yağış olasılığı tam sayı olmalıdır.")
      .min(5, "Yağış olasılığı eşiği en az %5 olmalıdır.")
      .max(100, "Yağış olasılığı eşiği en fazla %100 olabilir."),
    defaultLocationName: z
      .string()
      .trim()
      .max(100, "Konum adı en fazla 100 karakter olabilir.")
      .default(""),
    defaultLat: optionalCoordSchema(-90, 90, "Enlem"),
    defaultLng: optionalCoordSchema(-180, 180, "Boylam"),
  })
  .refine((data) => data.weatherWindCautionMax > data.weatherWindSafeMax, {
    path: ["weatherWindCautionMax"],
    message: "Dikkatli uçuş rüzgâr eşiği, uygun uçuş eşiğinden büyük olmalıdır.",
  })
  .refine(
    (data) =>
      (data.defaultLat === null && data.defaultLng === null) ||
      (data.defaultLat !== null && data.defaultLng !== null),
    {
      path: ["defaultLng"],
      message: "Enlem ve boylam birlikte girilmeli veya birlikte boş bırakılmalıdır.",
    },
  );

export type UpdateWeatherSettingsInput = z.infer<
  typeof updateWeatherSettingsSchema
>;

export const getWeatherPreviewSchema = z.object({
  fieldId: z.string().trim().min(1).optional().nullable(),
  date: z.string().regex(DATE_RE, "Tarih YYYY-AA-GG biçiminde olmalıdır.").optional(),
});

export const postponeAppointmentWeatherSchema = z.object({
  appointmentId: z.string().trim().min(1, "Randevu seçimi zorunludur."),
  newDate: z.string().regex(DATE_RE, "Yeni tarih YYYY-AA-GG biçiminde olmalıdır."),
  newTimeSlot: z.enum(TIME_SLOTS, { message: "Geçersiz zaman dilimi." }),
  note: z.string().trim().max(300, "Not en fazla 300 karakter olabilir.").optional(),
  sendCustomerNotification: z.boolean().default(true),
});

export type PostponeAppointmentWeatherInput = z.infer<
  typeof postponeAppointmentWeatherSchema
>;
