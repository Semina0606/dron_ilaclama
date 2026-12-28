-- AlterTable
ALTER TABLE "Receivable" ALTER COLUMN "operationId" DROP NOT NULL;
ALTER TABLE "Receivable" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
