import { z } from "zod";
import Decimal from "decimal.js";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from "@/lib/finance-constants";
import { parseDateOnly } from "@/lib/date";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const MONEY_RE = /^\d+(?:[.,]\d{1,2})?$/;

const dateOnlySchema = z
  .string()
  .trim()
  .regex(DATE_RE, "Tarih YYYY-AA-GG biçiminde olmalıdır.")
  .refine((val) => {
    try {
      parseDateOnly(val);
      return true;
    } catch {
      return false;
    }
  }, "Geçersiz takvim tarihi.");

const positiveMoneySchema = z
  .string()
  .trim()
  .regex(MONEY_RE, "Tutar en fazla 2 ondalıklı pozitif sayı olmalıdır.")
  .transform((val) => val.replace(",", "."))
  .refine((val) => {
    const d = new Decimal(val);
    return d.gt(0) && d.lte("9999999999.99");
  }, "Tutar 0'dan büyük olmalıdır.");

const checkFieldsSchema = z.object({
  checkNo: z.string().trim().max(64).optional().nullable(),
  checkDueDate: dateOnlySchema.optional().nullable(),
});

function validateCheckRequirement(
  data: {
    method: string;
    checkNo?: string | null;
    checkDueDate?: string | null;
  },
  ctx: z.RefinementCtx,
) {
  if (data.method === "CHECK") {
    if (!data.checkNo || data.checkNo.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkNo"],
        message: "Çek ödemelerinde çek numarası zorunludur.",
      });
    }
    if (!data.checkDueDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["checkDueDate"],
        message: "Çek ödemelerinde vade tarihi zorunludur.",
      });
    }
  }
}

export const addIncomeSchema = z
  .object({
    category: z.enum(INCOME_CATEGORIES, {
      message: "Geçerli bir gelir kategorisi seçin.",
    }),
    amount: positiveMoneySchema,
    date: dateOnlySchema,
    method: z.enum(PAYMENT_METHODS, {
      message: "Geçerli bir ödeme yöntemi seçin.",
    }),
    customerId: z.string().trim().min(1).optional().nullable(),
    description: z.string().trim().max(500).default(""),
    ...checkFieldsSchema.shape,
  })
  .superRefine(validateCheckRequirement);

export type AddIncomeInput = z.infer<typeof addIncomeSchema>;

export const addExpenseSchema = z
  .object({
    category: z.enum(EXPENSE_CATEGORIES, {
      message: "Geçerli bir gider kategorisi seçin.",
    }),
    amount: positiveMoneySchema,
    date: dateOnlySchema,
    method: z.enum(PAYMENT_METHODS, {
      message: "Geçerli bir ödeme yöntemi seçin.",
    }),
    description: z.string().trim().max(500).default(""),
    ...checkFieldsSchema.shape,
  })
  .superRefine(validateCheckRequirement);

export type AddExpenseInput = z.infer<typeof addExpenseSchema>;

export const allocationItemSchema = z.object({
  receivableId: z.string().trim().min(1, "Alacak kimliği zorunludur."),
  amount: positiveMoneySchema,
});

export const recordCustomerPaymentSchema = z
  .object({
    customerId: z.string().trim().min(1, "Müşteri seçimi zorunludur."),
    amount: positiveMoneySchema,
    date: dateOnlySchema,
    method: z.enum(PAYMENT_METHODS, {
      message: "Geçerli bir ödeme yöntemi seçin.",
    }),
    category: z.enum(INCOME_CATEGORIES).default("İlaçlama Hizmeti"),
    description: z.string().trim().max(500).default(""),
    autoAllocate: z.boolean().default(true),
    allocations: z.array(allocationItemSchema).max(100).optional(),
    ...checkFieldsSchema.shape,
  })
  .superRefine(validateCheckRequirement);

export type RecordCustomerPaymentInput = z.infer<
  typeof recordCustomerPaymentSchema
>;

export const autoAllocateAdvanceSchema = z.object({
  customerId: z.string().trim().min(1, "Müşteri kimliği zorunludur."),
});

export const reverseTransactionSchema = z.object({
  id: z.string().trim().min(1, "İşlem kimliği zorunludur."),
  reason: z
    .string()
    .trim()
    .min(3, "Ters kayıt nedeni en az 3 karakter olmalıdır.")
    .max(300, "Ters kayıt nedeni en fazla 300 karakter olabilir."),
});

export const setReceivableDueDateSchema = z.object({
  receivableId: z.string().trim().min(1, "Alacak kimliği zorunludur."),
  dueDate: dateOnlySchema,
});

export const updateCheckStatusSchema = z
  .object({
    transactionId: z.string().trim().min(1, "İşlem kimliği zorunludur."),
    checkStatus: z.enum(["CASHED", "BOUNCED"], {
      message: "Geçerli bir çek durumu seçin.",
    }),
    reason: z.string().trim().max(300).optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.checkStatus === "BOUNCED" &&
      (!data.reason || data.reason.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Karşılıksız çek için en az 3 karakterlik neden girin.",
      });
    }
  });

export const createRecurringExpenseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Başlık en az 2 karakter olmalıdır.")
    .max(120),
  category: z.enum(EXPENSE_CATEGORIES, {
    message: "Geçerli bir gider kategorisi seçin.",
  }),
  amount: positiveMoneySchema,
  method: z.enum(PAYMENT_METHODS).default("BANK_TRANSFER"),
  dayOfMonth: z.coerce
    .number()
    .int()
    .min(1, "Ay günü 1 ile 28 arasında olmalıdır.")
    .max(28, "Ay günü 1 ile 28 arasında olmalıdır."),
  startsOn: dateOnlySchema,
  endsOn: dateOnlySchema.optional().nullable(),
  description: z.string().trim().max(400).default(""),
});

export type CreateRecurringExpenseInput = z.infer<
  typeof createRecurringExpenseSchema
>;

export const toggleRecurringExpenseSchema = z.object({
  id: z.string().trim().min(1),
  isActive: z.boolean(),
});

export const approveDraftTransactionSchema = z.object({
  id: z.string().trim().min(1, "Taslak kimliği zorunludur."),
  amount: positiveMoneySchema,
  date: dateOnlySchema,
  method: z.enum(PAYMENT_METHODS),
  description: z.string().trim().max(500).default(""),
});

export const discardDraftTransactionSchema = z.object({
  id: z.string().trim().min(1, "Taslak kimliği zorunludur."),
  reason: z.string().trim().min(3, "İptal nedeni zorunludur.").max(300),
});

export const lockPeriodSchema = z.object({
  month: z.string().trim().regex(MONTH_RE, "Ay YYYY-AA biçiminde olmalıdır."),
  note: z.string().trim().max(300).optional(),
});

export const unlockPeriodSchema = z.object({
  month: z.string().trim().regex(MONTH_RE, "Ay YYYY-AA biçiminde olmalıdır."),
  reason: z
    .string()
    .trim()
    .min(5, "Dönem kilidini açma nedeni en az 5 karakter olmalıdır.")
    .max(300),
});

export const exportExcelSchema = z
  .object({
    startDate: dateOnlySchema,
    endDate: dateOnlySchema,
    type: z.enum(["ALL", "INCOME", "EXPENSE"]).default("ALL"),
    category: z.string().trim().max(80).optional(),
    customerId: z.string().trim().max(80).optional(),
  })
  .superRefine((data, ctx) => {
    const start = parseDateOnly(data.startDate).getTime();
    const end = parseDateOnly(data.endDate).getTime();
    if (end < start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Bitiş tarihi başlangıç tarihinden önce olamaz.",
      });
      return;
    }
    const maxDays = 366;
    const diffDays = (end - start) / (24 * 60 * 60 * 1000);
    if (diffDays > maxDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Excel dışa aktarımı en fazla 366 günlük aralık için alınabilir.",
      });
    }
  });

export type ExportExcelInput = z.infer<typeof exportExcelSchema>;
