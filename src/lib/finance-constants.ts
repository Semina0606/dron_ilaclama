export const INCOME_CATEGORIES = [
  "İlaçlama Hizmeti",
  "Ek Hizmet",
  "Avans/Kapora",
] as const;

export const EXPENSE_CATEGORIES = [
  "Yakıt/Jeneratör",
  "Batarya/Yedek Parça",
  "İlaç Alımı",
  "Bakım/Onarım",
  "Personel",
  "Sigorta",
  "Diğer",
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const PAYMENT_METHODS = [
  "CASH",
  "BANK_TRANSFER",
  "CREDIT_CARD",
  "CHECK",
] as const;

export type PaymentMethodValue = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethodValue, string> = {
  CASH: "Nakit",
  BANK_TRANSFER: "Havale / EFT",
  CREDIT_CARD: "Kredi Kartı",
  CHECK: "Çek",
};

export const CHECK_STATUSES = ["PENDING", "CASHED", "BOUNCED"] as const;
export type CheckStatusValue = (typeof CHECK_STATUSES)[number];

export const CHECK_STATUS_LABELS: Record<CheckStatusValue, string> = {
  PENDING: "Beklemede",
  CASHED: "Tahsil Edildi",
  BOUNCED: "Karşılıksız",
};

export type DerivedReceivableStatus =
  | "PAID"
  | "PARTIAL"
  | "PENDING"
  | "OVERDUE"
  | "AT_HARVEST";

export const RECEIVABLE_STATUS_LABELS: Record<DerivedReceivableStatus, string> =
  {
    PAID: "Ödendi",
    PARTIAL: "Kısmi Ödendi",
    PENDING: "Bekliyor",
    OVERDUE: "Gecikmiş",
    AT_HARVEST: "Hasatta Ödeme",
  };

export const TRANSACTION_RECEIPT_OWNER_TYPE = "transaction_receipt";

export const FINANCE_CACHE_TAG = "finance-summary";
export const DASHBOARD_CACHE_TAG = "dashboard-summary";
