import type { StatusBadgeVariant } from "@/components/shared/status-badge";
import type {
  ChemicalSupplierValue,
  OperationStatusValue,
  PaymentDueTypeValue,
} from "@/server/services/operation-types";
import type { QuoteStatusValue } from "@/server/services/quote-query.service";

export const OPERATION_STATUS_BADGE: Record<
  OperationStatusValue,
  { variant: StatusBadgeVariant; label: string }
> = {
  PLANNED: { variant: "pending", label: "Planlandı" },
  IN_PROGRESS: { variant: "upcoming", label: "Devam Ediyor" },
  COMPLETED: { variant: "completed", label: "Tamamlandı" },
  CANCELLED: { variant: "overdue", label: "İptal Edildi" },
};

export const DUE_TYPE_LABELS: Record<PaymentDueTypeValue, string> = {
  ON_DELIVERY: "İş Tesliminde",
  AT_HARVEST: "Hasatta",
  FIXED: "Sabit Vade",
};

export const CHEMICAL_SUPPLIER_LABELS: Record<ChemicalSupplierValue, string> = {
  BUSINESS: "İşletme Temin",
  CUSTOMER: "Müşteri Temin",
};

export const QUOTE_STATUS_BADGE: Record<
  QuoteStatusValue,
  { variant: StatusBadgeVariant; label: string }
> = {
  DRAFT: { variant: "pending", label: "Taslak" },
  SENT: { variant: "upcoming", label: "Gönderildi" },
  ACCEPTED: { variant: "completed", label: "Kabul Edildi" },
  REJECTED: { variant: "overdue", label: "Reddedildi" },
  EXPIRED: { variant: "overdue", label: "Süresi Doldu" },
};
