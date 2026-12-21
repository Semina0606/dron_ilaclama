-- CreateEnum
CREATE TYPE "VatMode" AS ENUM ('INCLUDED', 'EXCLUDED');

-- CreateEnum
CREATE TYPE "PricingModel" AS ENUM ('PER_DECARE', 'HOURLY', 'HYBRID');

-- CreateEnum
CREATE TYPE "PaymentDueType" AS ENUM ('FIXED', 'AT_HARVEST', 'ON_DELIVERY');

-- CreateEnum
CREATE TYPE "ChemicalSupplier" AS ENUM ('BUSINESS', 'CUSTOMER');

-- CreateEnum
CREATE TYPE "OperationStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "QuoteStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- CreateTable
CREATE TABLE "PricingSettings" (
    "id" TEXT NOT NULL,
    "singletonKey" TEXT NOT NULL DEFAULT 'default',
    "hourlyRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "decareRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "vatRate" DECIMAL(5,2) NOT NULL DEFAULT 20,
    "vatMode" "VatMode" NOT NULL DEFAULT 'EXCLUDED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerPriceOverride" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "hourlyRate" DECIMAL(12,2),
    "decareRate" DECIMAL(12,2),
    "validFrom" DATE NOT NULL,
    "validTo" DATE,
    "note" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerPriceOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quote" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "fieldId" TEXT,
    "leadName" TEXT,
    "leadPhone" TEXT,
    "pricingModel" "PricingModel" NOT NULL,
    "estimatedDecare" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "estimatedDurationHours" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "estimatedTravelHours" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "billableTravel" BOOLEAN NOT NULL DEFAULT false,
    "hourlyRateSnapshot" DECIMAL(12,2) NOT NULL,
    "decareRateSnapshot" DECIMAL(12,2) NOT NULL,
    "vatRateSnapshot" DECIMAL(5,2) NOT NULL,
    "vatModeSnapshot" "VatMode" NOT NULL,
    "priceSource" TEXT NOT NULL DEFAULT 'GENERAL',
    "extraFee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "extraFeeNote" TEXT,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "vatAmount" DECIMAL(12,2) NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "lines" JSONB,
    "validUntil" DATE NOT NULL,
    "status" "QuoteStatus" NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "createdById" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Quote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SprayingOperation" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "quoteId" TEXT,
    "operatorId" TEXT NOT NULL,
    "operationDate" DATE NOT NULL,
    "durationHours" DECIMAL(6,2) NOT NULL,
    "travelHours" DECIMAL(6,2),
    "billableTravel" BOOLEAN NOT NULL DEFAULT false,
    "sprayedDecare" DECIMAL(10,2) NOT NULL,
    "pricingModel" "PricingModel" NOT NULL,
    "hourlyRateSnapshot" DECIMAL(12,2) NOT NULL,
    "decareRateSnapshot" DECIMAL(12,2) NOT NULL,
    "vatRateSnapshot" DECIMAL(5,2) NOT NULL,
    "vatModeSnapshot" "VatMode" NOT NULL,
    "priceSource" TEXT NOT NULL DEFAULT 'GENERAL',
    "extraFee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "extraFeeNote" TEXT,
    "discount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "vatAmount" DECIMAL(12,2) NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "dueType" "PaymentDueType" NOT NULL DEFAULT 'ON_DELIVERY',
    "paymentDueDate" DATE,
    "chemicalSuppliedBy" "ChemicalSupplier" NOT NULL DEFAULT 'BUSINESS',
    "status" "OperationStatus" NOT NULL DEFAULT 'PLANNED',
    "notes" TEXT,
    "cancelReason" TEXT,
    "completedAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SprayingOperation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PricingSettings_singletonKey_key" ON "PricingSettings"("singletonKey");

-- CreateIndex
CREATE INDEX "CustomerPriceOverride_customerId_validFrom_validTo_idx" ON "CustomerPriceOverride"("customerId", "validFrom", "validTo");

-- CreateIndex
CREATE INDEX "CustomerPriceOverride_deletedAt_idx" ON "CustomerPriceOverride"("deletedAt");

-- CreateIndex
CREATE INDEX "Quote_customerId_idx" ON "Quote"("customerId");

-- CreateIndex
CREATE INDEX "Quote_status_idx" ON "Quote"("status");

-- CreateIndex
CREATE INDEX "Quote_validUntil_idx" ON "Quote"("validUntil");

-- CreateIndex
CREATE INDEX "Quote_deletedAt_idx" ON "Quote"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SprayingOperation_appointmentId_key" ON "SprayingOperation"("appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "SprayingOperation_quoteId_key" ON "SprayingOperation"("quoteId");

-- CreateIndex
CREATE INDEX "SprayingOperation_customerId_idx" ON "SprayingOperation"("customerId");

-- CreateIndex
CREATE INDEX "SprayingOperation_operationDate_idx" ON "SprayingOperation"("operationDate");

-- CreateIndex
CREATE INDEX "SprayingOperation_status_idx" ON "SprayingOperation"("status");

-- CreateIndex
CREATE INDEX "SprayingOperation_operatorId_idx" ON "SprayingOperation"("operatorId");

-- CreateIndex
CREATE INDEX "SprayingOperation_fieldId_idx" ON "SprayingOperation"("fieldId");

-- CreateIndex
CREATE INDEX "SprayingOperation_deletedAt_idx" ON "SprayingOperation"("deletedAt");

-- AddForeignKey
ALTER TABLE "CustomerPriceOverride" ADD CONSTRAINT "CustomerPriceOverride_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayingOperation" ADD CONSTRAINT "SprayingOperation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayingOperation" ADD CONSTRAINT "SprayingOperation_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayingOperation" ADD CONSTRAINT "SprayingOperation_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayingOperation" ADD CONSTRAINT "SprayingOperation_quoteId_fkey" FOREIGN KEY ("quoteId") REFERENCES "Quote"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayingOperation" ADD CONSTRAINT "SprayingOperation_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
