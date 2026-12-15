import type { Prisma } from "@/generated/prisma/client";
import { toDateOnlyString } from "@/lib/date";
import type {
  PricingModelValue,
  PriceSourceValue,
  VatModeValue,
} from "@/lib/pricing";
import { AuthError, type SessionUser } from "@/server/dal/guards";

export const OPERATION_PHOTO_OWNER_TYPE = "operation_photo";

export type PaymentDueTypeValue = "FIXED" | "AT_HARVEST" | "ON_DELIVERY";
export type ChemicalSupplierValue = "BUSINESS" | "CUSTOMER";
export type OperationStatusValue =
  | "PLANNED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export interface OperationPricingDTO {
  hourlyRateSnapshot: string;
  decareRateSnapshot: string;
  vatRateSnapshot: string;
  vatModeSnapshot: VatModeValue;
  priceSource: PriceSourceValue;
  billableTravel: boolean;
  extraFee: string;
  extraFeeNote: string;
  discount: string;
  subtotal: string;
  vatAmount: string;
  totalAmount: string;
}

export type OperationPhotoTag = "BEFORE" | "AFTER";

export interface OperationPhotoDTO {
  id: string;
  url: string;
  mime: string;
  tag: OperationPhotoTag | null;
  createdAt: string;
}

export interface OperationDTO {
  id: string;
  customerId: string;
  customerName: string;
  fieldId: string;
  fieldName: string;
  fieldCropType: string;
  sensitiveNeighborNote: string | null;
  appointmentId: string | null;
  quoteId: string | null;
  operatorId: string;
  operatorName: string;
  droneId: string | null;
  droneName: string | null;
  operationDate: string;
  durationHours: string;
  travelHours: string | null;
  sprayedDecare: string;
  pricingModel: PricingModelValue;
  dueType: PaymentDueTypeValue;
  paymentDueDate: string | null;
  chemicalSuppliedBy: ChemicalSupplierValue;
  weatherWindKmh: string | null;
  weatherTempC: string | null;
  status: OperationStatusValue;
  notes: string;
  cancelReason: string | null;
  completedAt: string | null;
  createdAt: string;
  /** OPERATOR icin her zaman null (fiyat bilgisi sunucudan hic donmez) */
  pricing: OperationPricingDTO | null;
}

export const OPERATION_INCLUDE = {
  customer: { select: { id: true, fullName: true } },
  field: {
    select: {
      id: true,
      name: true,
      cropType: true,
      sensitiveNeighborNote: true,
    },
  },
  operator: { select: { id: true, name: true } },
  drone: { select: { id: true, name: true } },
} as const;

export type OperationWithRelations = Prisma.SprayingOperationGetPayload<{
  include: typeof OPERATION_INCLUDE;
}>;

export type SerializableOperationRow = Omit<
  OperationWithRelations,
  "drone" | "droneId" | "droneHoursApplied" | "weatherWindKmh" | "weatherTempC"
> & {
  drone?: { id: string; name: string } | null;
  droneId?: string | null;
  droneHoursApplied?: boolean;
  weatherWindKmh?: Prisma.Decimal | null;
  weatherTempC?: Prisma.Decimal | null;
};

export function serializeOperation(
  row: SerializableOperationRow,
  includePricing: boolean,
): OperationDTO {
  return {
    id: row.id,
    customerId: row.customerId,
    customerName: row.customer.fullName,
    fieldId: row.fieldId,
    fieldName: row.field.name,
    fieldCropType: row.field.cropType,
    sensitiveNeighborNote: row.field.sensitiveNeighborNote,
    appointmentId: row.appointmentId,
    quoteId: row.quoteId,
    operatorId: row.operatorId,
    operatorName: row.operator.name,
    droneId: row.droneId ?? null,
    droneName: row.drone?.name ?? null,
    operationDate: toDateOnlyString(row.operationDate),
    durationHours: row.durationHours.toFixed(2),
    travelHours: row.travelHours ? row.travelHours.toFixed(2) : null,
    sprayedDecare: row.sprayedDecare.toFixed(2),
    pricingModel: row.pricingModel,
    dueType: row.dueType,
    paymentDueDate: row.paymentDueDate
      ? toDateOnlyString(row.paymentDueDate)
      : null,
    chemicalSuppliedBy: row.chemicalSuppliedBy,
    weatherWindKmh: row.weatherWindKmh ? row.weatherWindKmh.toFixed(2) : null,
    weatherTempC: row.weatherTempC ? row.weatherTempC.toFixed(2) : null,
    status: row.status,
    notes: row.notes ?? "",
    cancelReason: row.cancelReason,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    pricing: includePricing
      ? {
          hourlyRateSnapshot: row.hourlyRateSnapshot.toFixed(2),
          decareRateSnapshot: row.decareRateSnapshot.toFixed(2),
          vatRateSnapshot: row.vatRateSnapshot.toFixed(2),
          vatModeSnapshot: row.vatModeSnapshot,
          priceSource: row.priceSource as PriceSourceValue,
          billableTravel: row.billableTravel,
          extraFee: row.extraFee.toFixed(2),
          extraFeeNote: row.extraFeeNote ?? "",
          discount: row.discount.toFixed(2),
          subtotal: row.subtotal.toFixed(2),
          vatAmount: row.vatAmount.toFixed(2),
          totalAmount: row.totalAmount.toFixed(2),
        }
      : null,
  };
}

export function assertOperationActorAccess(
  operation: { operatorId: string },
  actor: SessionUser,
): void {
  if (actor.role === "ADMIN") return;
  if (actor.role === "OPERATOR" && operation.operatorId === actor.id) return;
  throw new AuthError(
    "FORBIDDEN",
    "Bu operasyon kaydına erişim veya düzenleme yetkiniz yok.",
  );
}
