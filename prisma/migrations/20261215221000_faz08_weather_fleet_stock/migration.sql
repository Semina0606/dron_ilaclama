-- AlterEnum
ALTER TYPE "InAppNotificationType" ADD VALUE 'WEATHER_ALERT';

-- CreateEnum
CREATE TYPE "DroneStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'RETIRED');

-- CreateEnum
CREATE TYPE "BatteryStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'RETIRED');

-- CreateEnum
CREATE TYPE "ChemicalUnit" AS ENUM ('LITER', 'KILOGRAM');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('IN', 'OUT', 'ADJUST');

-- AlterTable
ALTER TABLE "BusinessProfile"
ADD COLUMN "defaultLat" DECIMAL(9,6),
ADD COLUMN "defaultLng" DECIMAL(9,6),
ADD COLUMN "defaultLocationName" TEXT NOT NULL DEFAULT '',
ADD COLUMN "weatherWindSafeMax" DECIMAL(5,2) NOT NULL DEFAULT 12,
ADD COLUMN "weatherWindCautionMax" DECIMAL(5,2) NOT NULL DEFAULT 18,
ADD COLUMN "weatherPrecipProbMax" INTEGER NOT NULL DEFAULT 30;

-- AlterTable
ALTER TABLE "SprayingOperation"
ADD COLUMN "droneId" TEXT,
ADD COLUMN "droneHoursApplied" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "weatherWindKmh" DECIMAL(5,2),
ADD COLUMN "weatherTempC" DECIMAL(5,2);

-- CreateTable
CREATE TABLE "WeatherCache" (
    "id" TEXT NOT NULL,
    "gridKey" TEXT NOT NULL,
    "lat" DECIMAL(9,6) NOT NULL,
    "lng" DECIMAL(9,6) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeatherCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Drone" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "serialNo" TEXT NOT NULL,
    "totalFlightHours" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "lastMaintenanceAt" DATE,
    "nextMaintenanceHours" DECIMAL(8,2) NOT NULL DEFAULT 100,
    "maintenanceWarnBeforeHours" DECIMAL(6,2) NOT NULL DEFAULT 10,
    "status" "DroneStatus" NOT NULL DEFAULT 'ACTIVE',
    "pilotLicenseExpiry" DATE,
    "insuranceExpiry" DATE,
    "notes" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Drone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Battery" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "droneId" TEXT,
    "cycleCount" INTEGER NOT NULL DEFAULT 0,
    "maxCycles" INTEGER NOT NULL DEFAULT 300,
    "healthPercent" INTEGER NOT NULL DEFAULT 100,
    "status" "BatteryStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastCheckedAt" DATE,
    "notes" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Battery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaintenanceLog" (
    "id" TEXT NOT NULL,
    "droneId" TEXT,
    "batteryId" TEXT,
    "performedAt" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "flightHoursAtService" DECIMAL(8,2),
    "nextMaintenanceHours" DECIMAL(8,2),
    "cost" DECIMAL(12,2),
    "description" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaintenanceLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChemicalStock" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" "ChemicalUnit" NOT NULL DEFAULT 'LITER',
    "currentQuantity" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "criticalThreshold" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "unitCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChemicalStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "chemicalStockId" TEXT NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "balanceAfter" DECIMAL(12,3) NOT NULL,
    "operationId" TEXT,
    "reversesMovementId" TEXT,
    "reason" TEXT NOT NULL DEFAULT '',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SprayingOperation_droneId_idx" ON "SprayingOperation"("droneId");

-- CreateIndex
CREATE UNIQUE INDEX "WeatherCache_gridKey_key" ON "WeatherCache"("gridKey");

-- CreateIndex
CREATE INDEX "WeatherCache_fetchedAt_idx" ON "WeatherCache"("fetchedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Drone_serialNo_key" ON "Drone"("serialNo");

-- CreateIndex
CREATE INDEX "Drone_status_idx" ON "Drone"("status");

-- CreateIndex
CREATE INDEX "Drone_deletedAt_idx" ON "Drone"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Battery_code_key" ON "Battery"("code");

-- CreateIndex
CREATE INDEX "Battery_droneId_idx" ON "Battery"("droneId");

-- CreateIndex
CREATE INDEX "Battery_status_idx" ON "Battery"("status");

-- CreateIndex
CREATE INDEX "Battery_deletedAt_idx" ON "Battery"("deletedAt");

-- CreateIndex
CREATE INDEX "MaintenanceLog_droneId_idx" ON "MaintenanceLog"("droneId");

-- CreateIndex
CREATE INDEX "MaintenanceLog_batteryId_idx" ON "MaintenanceLog"("batteryId");

-- CreateIndex
CREATE INDEX "MaintenanceLog_performedAt_idx" ON "MaintenanceLog"("performedAt");

-- CreateIndex
CREATE INDEX "ChemicalStock_name_idx" ON "ChemicalStock"("name");

-- CreateIndex
CREATE INDEX "ChemicalStock_deletedAt_idx" ON "ChemicalStock"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_reversesMovementId_key" ON "StockMovement"("reversesMovementId");

-- CreateIndex
CREATE INDEX "StockMovement_chemicalStockId_idx" ON "StockMovement"("chemicalStockId");

-- CreateIndex
CREATE INDEX "StockMovement_operationId_idx" ON "StockMovement"("operationId");

-- CreateIndex
CREATE INDEX "StockMovement_type_idx" ON "StockMovement"("type");

-- CreateIndex
CREATE INDEX "StockMovement_createdAt_idx" ON "StockMovement"("createdAt");

-- AddForeignKey
ALTER TABLE "SprayingOperation" ADD CONSTRAINT "SprayingOperation_droneId_fkey" FOREIGN KEY ("droneId") REFERENCES "Drone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Battery" ADD CONSTRAINT "Battery_droneId_fkey" FOREIGN KEY ("droneId") REFERENCES "Drone"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceLog" ADD CONSTRAINT "MaintenanceLog_droneId_fkey" FOREIGN KEY ("droneId") REFERENCES "Drone"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceLog" ADD CONSTRAINT "MaintenanceLog_batteryId_fkey" FOREIGN KEY ("batteryId") REFERENCES "Battery"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaintenanceLog" ADD CONSTRAINT "MaintenanceLog_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_chemicalStockId_fkey" FOREIGN KEY ("chemicalStockId") REFERENCES "ChemicalStock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "SprayingOperation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_reversesMovementId_fkey" FOREIGN KEY ("reversesMovementId") REFERENCES "StockMovement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
