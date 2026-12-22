-- AlterTable
ALTER TABLE "Appointment" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "AuditLog" ADD COLUMN     "organizationId" TEXT;

-- AlterTable
ALTER TABLE "Battery" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "BlockedDate" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "BusinessProfile" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "ChemicalStock" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "CustomerFeedback" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "CustomerPriceOverride" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "DayPlan" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "Drone" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "Field" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "FileAsset" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "FollowUp" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "InAppNotification" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "MaintenanceLog" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "MessageTemplate" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "NotificationLog" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "PeriodLock" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "PricingSettings" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "Quote" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "Receivable" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "RecurringExpense" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "ReminderSettings" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "SprayLog" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "SprayingOperation" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "organizationId" TEXT NOT NULL DEFAULT 'org_default_drotar';

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);
-- Seed default organization so existing rows satisfy FK constraint
INSERT INTO "Organization" ("id", "name", "slug", "isActive", "updatedAt") VALUES ('org_default_drotar', 'DROTAR Demo Tarım', 'drotar-demo', true, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING;


-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE INDEX "Organization_isActive_idx" ON "Organization"("isActive");

-- CreateIndex
CREATE INDEX "Appointment_organizationId_idx" ON "Appointment"("organizationId");

-- CreateIndex
CREATE INDEX "AuditLog_organizationId_idx" ON "AuditLog"("organizationId");

-- CreateIndex
CREATE INDEX "Battery_organizationId_idx" ON "Battery"("organizationId");

-- CreateIndex
CREATE INDEX "BlockedDate_organizationId_idx" ON "BlockedDate"("organizationId");

-- CreateIndex
CREATE INDEX "BusinessProfile_organizationId_idx" ON "BusinessProfile"("organizationId");

-- CreateIndex
CREATE INDEX "ChemicalStock_organizationId_idx" ON "ChemicalStock"("organizationId");

-- CreateIndex
CREATE INDEX "Customer_organizationId_idx" ON "Customer"("organizationId");

-- CreateIndex
CREATE INDEX "CustomerFeedback_organizationId_idx" ON "CustomerFeedback"("organizationId");

-- CreateIndex
CREATE INDEX "CustomerPriceOverride_organizationId_idx" ON "CustomerPriceOverride"("organizationId");

-- CreateIndex
CREATE INDEX "DayPlan_organizationId_idx" ON "DayPlan"("organizationId");

-- CreateIndex
CREATE INDEX "Drone_organizationId_idx" ON "Drone"("organizationId");

-- CreateIndex
CREATE INDEX "Field_organizationId_idx" ON "Field"("organizationId");

-- CreateIndex
CREATE INDEX "FileAsset_organizationId_idx" ON "FileAsset"("organizationId");

-- CreateIndex
CREATE INDEX "FollowUp_organizationId_idx" ON "FollowUp"("organizationId");

-- CreateIndex
CREATE INDEX "InAppNotification_organizationId_idx" ON "InAppNotification"("organizationId");

-- CreateIndex
CREATE INDEX "MaintenanceLog_organizationId_idx" ON "MaintenanceLog"("organizationId");

-- CreateIndex
CREATE INDEX "MessageTemplate_organizationId_idx" ON "MessageTemplate"("organizationId");

-- CreateIndex
CREATE INDEX "NotificationLog_organizationId_idx" ON "NotificationLog"("organizationId");

-- CreateIndex
CREATE INDEX "PeriodLock_organizationId_idx" ON "PeriodLock"("organizationId");

-- CreateIndex
CREATE INDEX "PricingSettings_organizationId_idx" ON "PricingSettings"("organizationId");

-- CreateIndex
CREATE INDEX "Quote_organizationId_idx" ON "Quote"("organizationId");

-- CreateIndex
CREATE INDEX "Receivable_organizationId_idx" ON "Receivable"("organizationId");

-- CreateIndex
CREATE INDEX "RecurringExpense_organizationId_idx" ON "RecurringExpense"("organizationId");

-- CreateIndex
CREATE INDEX "ReminderSettings_organizationId_idx" ON "ReminderSettings"("organizationId");

-- CreateIndex
CREATE INDEX "SprayLog_organizationId_idx" ON "SprayLog"("organizationId");

-- CreateIndex
CREATE INDEX "SprayingOperation_organizationId_idx" ON "SprayingOperation"("organizationId");

-- CreateIndex
CREATE INDEX "StockMovement_organizationId_idx" ON "StockMovement"("organizationId");

-- CreateIndex
CREATE INDEX "Transaction_organizationId_idx" ON "Transaction"("organizationId");

-- CreateIndex
CREATE INDEX "User_organizationId_idx" ON "User"("organizationId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FileAsset" ADD CONSTRAINT "FileAsset_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessProfile" ADD CONSTRAINT "BusinessProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Field" ADD CONSTRAINT "Field_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BlockedDate" ADD CONSTRAINT "BlockedDate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingSettings" ADD CONSTRAINT "PricingSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerPriceOverride" ADD CONSTRAINT "CustomerPriceOverride_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quote" ADD CONSTRAINT "Quote_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayingOperation" ADD CONSTRAINT "SprayingOperation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringExpense" ADD CONSTRAINT "RecurringExpense_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeriodLock" ADD CONSTRAINT "PeriodLock_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessageTemplate" ADD CONSTRAINT "MessageTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderSettings" ADD CONSTRAINT "ReminderSettings_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NotificationLog" ADD CONSTRAINT "NotificationLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InAppNotification" ADD CONSTRAINT "InAppNotification_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Drone" ADD CONSTRAINT "Drone_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Battery" ADD CONSTRAINT "Battery_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceLog" ADD CONSTRAINT "MaintenanceLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChemicalStock" ADD CONSTRAINT "ChemicalStock_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayLog" ADD CONSTRAINT "SprayLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlan" ADD CONSTRAINT "DayPlan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

