import { z } from "zod";
import { normalizePhoneTR } from "@/lib/format";

const USER_ROLES = ["ADMIN", "OPERATOR", "CUSTOMER"] as const;

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

const COMMON_PASSWORDS = new Set([
  "1234567890",
  "12345678901",
  "0123456789",
  "password123",
  "password1234",
  "qwerty1234",
  "qwerty12345",
  "admin12345",
  "admin123456",
  "drotar1234",
  "drotar12345",
  "drotar2026",
  "turkiye123",
  "turkiye1234",
  "istanbul123",
  "ankara1234",
  "1111111111",
  "0000000000",
  "aaaaaaaaaa",
  "abcdefghij",
  "sifre12345",
  "sifre123456",
  "ilaclama123",
  "welcome123",
  "letmein123",
  "iloveyou123",
  "changeme123",
]);

export function isCommonPassword(password: string): boolean {
  const normalized = password.trim().toLowerCase();
  if (COMMON_PASSWORDS.has(normalized)) {
    return true;
  }
  if (/^(.)\1{9,}$/.test(normalized)) {
    return true;
  }
  if (
    "01234567890123456789".includes(normalized) ||
    "abcdefghijklmnopqrstuvwxyz".includes(normalized)
  ) {
    return true;
  }
  return false;
}

export const emailSchema = z
  .string()
  .trim()
  .min(1, "E-posta adresi zorunludur.")
  .max(254, "E-posta adresi çok uzun.")
  .email("Geçerli bir e-posta adresi girin.")
  .transform((val) => val.toLowerCase());

export const newPasswordSchema = z
  .string()
  .min(
    MIN_PASSWORD_LENGTH,
    `Şifre en az ${MIN_PASSWORD_LENGTH} karakter olmalıdır.`,
  )
  .max(
    MAX_PASSWORD_LENGTH,
    `Şifre en fazla ${MAX_PASSWORD_LENGTH} karakter olabilir.`,
  )
  .refine(
    (val) => !isCommonPassword(val),
    "Bu şifre çok yaygın veya tahmin edilebilir. Daha güçlü bir şifre seçin.",
  );

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Şifre zorunludur.")
    .max(MAX_PASSWORD_LENGTH, "Şifre çok uzun."),
});

export const verifyTwoFactorSchema = z.object({
  code: z
    .string()
    .trim()
    .min(6, "Doğrulama kodu en az 6 karakter olmalıdır.")
    .max(32, "Doğrulama kodu geçersiz."),
  isBackupCode: z.boolean().default(false),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, "Sıfırlama bağlantısı geçersiz."),
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, "Şifre tekrarı zorunludur."),
  })
  .refine((val) => val.newPassword === val.confirmPassword, {
    path: ["confirmPassword"],
    message: "Şifreler eşleşmiyor.",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "Mevcut şifrenizi girin.")
      .max(MAX_PASSWORD_LENGTH, "Şifre çok uzun."),
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, "Yeni şifre tekrarı zorunludur."),
  })
  .refine((val) => val.newPassword === val.confirmPassword, {
    path: ["confirmPassword"],
    message: "Yeni şifreler eşleşmiyor.",
  })
  .refine((val) => val.currentPassword !== val.newPassword, {
    path: ["newPassword"],
    message: "Yeni şifre mevcut şifreden farklı olmalıdır.",
  });

export const passwordConfirmSchema = z.object({
  password: z
    .string()
    .min(1, "Mevcut şifrenizi girin.")
    .max(MAX_PASSWORD_LENGTH, "Şifre çok uzun."),
});

export const totpCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "6 haneli doğrulama kodunu girin."),
});

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(120, "Ad soyad en fazla 120 karakter olabilir."),
  email: emailSchema,
  password: newPasswordSchema,
  role: z.enum(USER_ROLES, {
    message: "Geçerli bir rol seçin.",
  }),
});

export const updateUserRoleSchema = z.object({
  userId: z.string().trim().min(1, "Kullanıcı bilgisi eksik."),
  role: z.enum(USER_ROLES, {
    message: "Geçerli bir rol seçin.",
  }),
});

export const toggleUserActiveSchema = z.object({
  userId: z.string().trim().min(1, "Kullanıcı bilgisi eksik."),
  isActive: z.boolean(),
});

export const updateOwnProfileNameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(120, "Ad soyad en fazla 120 karakter olabilir."),
});

export const registerCustomerSchema = z
  .object({
    accountType: z.enum(["CUSTOMER", "ADMIN"]).optional().default("CUSTOMER"),
    companyName: z
      .string()
      .trim()
      .max(120, "Şirket adı en fazla 120 karakter olabilir.")
      .optional()
      .default(""),
    organizationSlug: z
      .string()
      .trim()
      .max(80, "Firma kodu en fazla 80 karakter olabilir.")
      .optional()
      .default(""),
    fullName: z
      .string()
      .trim()
      .min(2, "Ad soyad en az 2 karakter olmalıdır.")
      .max(120, "Ad soyad en fazla 120 karakter olabilir."),
    phone: z
      .string()
      .trim()
      .min(10, "Telefon numarası zorunludur.")
      .refine(
        (val) => normalizePhoneTR(val) !== null,
        "Geçerli bir Türkiye cep telefonu girin (örn. 0 532 123 45 67).",
      )
      .transform((val) => normalizePhoneTR(val)!),
    region: z
      .string()
      .trim()
      .min(2, "Bölge / ilçe bilgisi en az 2 karakter olmalıdır.")
      .max(120, "Bölge en fazla 120 karakter olabilir."),
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, "Şifre tekrarı zorunludur."),
    kvkkConsent: z
      .boolean()
      .refine(
        (val) => val === true,
        "Devam etmek için KVKK aydınlatma metnini onaylamalısınız.",
      ),
    website: z.string().max(200).optional().default(""),
  })
  .refine((val) => val.password === val.confirmPassword, {
    path: ["confirmPassword"],
    message: "Şifreler eşleşmiyor.",
  })
  .refine(
    (val) => val.accountType !== "ADMIN" || val.companyName.trim().length >= 2,
    {
      path: ["companyName"],
      message: "Yönetici hesabı için şirket / işletme adı en az 2 karakter olmalıdır.",
    },
  );

export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyTwoFactorInput = z.infer<typeof verifyTwoFactorSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type RegisterCustomerInput = z.infer<typeof registerCustomerSchema>;
