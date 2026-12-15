-- AlterEnum
ALTER TYPE "MessageTemplateKey" ADD VALUE 'FOLLOW_UP_SUGGESTION';

-- AlterEnum
ALTER TYPE "InAppNotificationType" ADD VALUE 'FOLLOW_UP_DUE';

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('OPEN', 'DONE', 'DISMISSED');

-- AlterTable
ALTER TABLE "FileAsset"
ADD COLUMN "tag" TEXT;

-- AlterTable
ALTER TABLE "BusinessProfile"
ADD COLUMN "seasonStartDate" DATE,
ADD COLUMN "seasonEndDate" DATE,
ADD COLUMN "dailyMaxHours" DECIMAL(5,2) NOT NULL DEFAULT 8,
ADD COLUMN "followUpCropTemplates" JSONB;

-- CreateTable
CREATE TABLE "SprayLog" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "registrationNo" TEXT,
    "dosePerDecare" DECIMAL(10,3) NOT NULL,
    "waterPerDecare" DECIMAL(10,2) NOT NULL,
    "targetPest" TEXT,
    "windKmh" DECIMAL(5,2),
    "tempC" DECIMAL(5,2),
    "preHarvestDays" INTEGER,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SprayLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerFeedback" (
    "id" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUp" (
    "id" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "operationId" TEXT,
    "dueDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'OPEN',
    "notifiedAt" TIMESTAMP(3),
    "customerNotifiedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DayPlan" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "operatorId" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DayPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DayPlanStop" (
    "id" TEXT NOT NULL,
    "dayPlanId" TEXT NOT NULL,
    "appointmentId" TEXT,
    "operationId" TEXT,
    "sortOrder" INTEGER NOT NULL,
    "estimatedHours" DECIMAL(6,2),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DayPlanStop_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SprayLog_operationId_idx" ON "SprayLog"("operationId");

-- CreateIndex
CREATE INDEX "SprayLog_createdAt_idx" ON "SprayLog"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerFeedback_operationId_key" ON "CustomerFeedback"("operationId");

-- CreateIndex
CREATE INDEX "CustomerFeedback_customerId_idx" ON "CustomerFeedback"("customerId");

-- CreateIndex
CREATE INDEX "CustomerFeedback_rating_idx" ON "CustomerFeedback"("rating");

-- CreateIndex
CREATE INDEX "FollowUp_fieldId_idx" ON "FollowUp"("fieldId");

-- CreateIndex
CREATE INDEX "FollowUp_customerId_idx" ON "FollowUp"("customerId");

-- CreateIndex
CREATE INDEX "FollowUp_operationId_idx" ON "FollowUp"("operationId");

-- CreateIndex
CREATE INDEX "FollowUp_dueDate_status_idx" ON "FollowUp"("dueDate", "status");

-- CreateIndex
CREATE INDEX "FollowUp_status_idx" ON "FollowUp"("status");

-- CreateIndex
CREATE UNIQUE INDEX "DayPlan_date_operatorId_key" ON "DayPlan"("date", "operatorId");

-- CreateIndex
CREATE INDEX "DayPlan_date_idx" ON "DayPlan"("date");

-- CreateIndex
CREATE INDEX "DayPlan_operatorId_idx" ON "DayPlan"("operatorId");

-- CreateIndex
CREATE UNIQUE INDEX "DayPlanStop_appointmentId_key" ON "DayPlanStop"("appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "DayPlanStop_operationId_key" ON "DayPlanStop"("operationId");

-- CreateIndex
CREATE INDEX "DayPlanStop_dayPlanId_sortOrder_idx" ON "DayPlanStop"("dayPlanId", "sortOrder");

-- CreateIndex
CREATE INDEX "DayPlanStop_appointmentId_idx" ON "DayPlanStop"("appointmentId");

-- CreateIndex
CREATE INDEX "DayPlanStop_operationId_idx" ON "DayPlanStop"("operationId");

-- AddForeignKey
ALTER TABLE "SprayLog" ADD CONSTRAINT "SprayLog_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "SprayingOperation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SprayLog" ADD CONSTRAINT "SprayLog_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "SprayingOperation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerFeedback" ADD CONSTRAINT "CustomerFeedback_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "Field"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "SprayingOperation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUp" ADD CONSTRAINT "FollowUp_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlan" ADD CONSTRAINT "DayPlan_operatorId_fkey" FOREIGN KEY ("operatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlanStop" ADD CONSTRAINT "DayPlanStop_dayPlanId_fkey" FOREIGN KEY ("dayPlanId") REFERENCES "DayPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlanStop" ADD CONSTRAINT "DayPlanStop_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayPlanStop" ADD CONSTRAINT "DayPlanStop_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "SprayingOperation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
