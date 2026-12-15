import { z } from "zod";
import { normalizePhoneTR } from "@/lib/format";

const TR_IBAN_RE = /^TR\d{24}$/;

export function normalizeIbanTR(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export const updateBusinessProfileSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, "İşletme unvanı en az 2 karakter olmalıdır.")
    .max(120, "İşletme unvanı en fazla 120 karakter olabilir."),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || normalizePhoneTR(val) !== null,
      "Geçerli bir Türkiye cep telefonu girin (örn. 0 532 123 45 67).",
    )
    .transform((val) => (val === "" ? "" : (normalizePhoneTR(val) ?? ""))),
  address: z
    .string()
    .trim()
    .max(300, "Adres en fazla 300 karakter olabilir."),
  iban: z
    .string()
    .trim()
    .transform((val) => (val === "" ? "" : normalizeIbanTR(val)))
    .refine(
      (val) => val === "" || TR_IBAN_RE.test(val),
      "IBAN 'TR' ile başlamalı ve toplam 26 karakter olmalıdır.",
    ),
  smsSignature: z
    .string()
    .trim()
    .max(40, "SMS imzası en fazla 40 karakter olabilir."),
});

export type UpdateBusinessProfileInput = z.infer<
  typeof updateBusinessProfileSchema
>;
