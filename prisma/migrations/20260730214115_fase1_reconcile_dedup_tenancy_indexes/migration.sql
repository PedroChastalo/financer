-- CreateEnum
CREATE TYPE "RecurrenceFrequency" AS ENUM ('WEEKLY', 'MONTHLY', 'YEARLY');

-- DropIndex
DROP INDEX "transaction_accountId_idx";

-- DropIndex
DROP INDEX "transaction_date_idx";

-- DropIndex
DROP INDEX "transaction_userId_idx";

-- AlterTable
ALTER TABLE "budget" ADD COLUMN     "workspaceId" TEXT,
ALTER COLUMN "limit" SET DATA TYPE DECIMAL(12,2),
ALTER COLUMN "spent" SET DATA TYPE DECIMAL(12,2);

-- AlterTable
ALTER TABLE "finance_account" ADD COLUMN     "openingBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "workspaceId" TEXT,
ALTER COLUMN "balance" SET DATA TYPE DECIMAL(12,2),
ALTER COLUMN "creditLimit" SET DATA TYPE DECIMAL(12,2);

-- AlterTable
ALTER TABLE "goal" ADD COLUMN     "workspaceId" TEXT,
ALTER COLUMN "targetAmount" SET DATA TYPE DECIMAL(12,2),
ALTER COLUMN "currentAmount" SET DATA TYPE DECIMAL(12,2);

-- AlterTable
ALTER TABLE "transaction" ADD COLUMN     "fingerprint" TEXT,
ADD COLUMN     "workspaceId" TEXT,
ALTER COLUMN "amount" SET DATA TYPE DECIMAL(12,2);

-- CreateTable
CREATE TABLE "category" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT,
    "name" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "icon" TEXT,
    "color" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recurring_transaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT,
    "accountId" TEXT NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "frequency" "RecurrenceFrequency" NOT NULL,
    "dayOfMonth" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "nextRunDate" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recurring_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "category_userId_idx" ON "category"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "category_userId_name_type_key" ON "category"("userId", "name", "type");

-- CreateIndex
CREATE INDEX "recurring_transaction_userId_idx" ON "recurring_transaction"("userId");

-- CreateIndex
CREATE INDEX "recurring_transaction_nextRunDate_idx" ON "recurring_transaction"("nextRunDate");

-- CreateIndex
CREATE INDEX "transaction_userId_date_idx" ON "transaction"("userId", "date");

-- CreateIndex
CREATE INDEX "transaction_accountId_date_idx" ON "transaction"("accountId", "date");

-- CreateIndex
CREATE INDEX "transaction_userId_category_date_idx" ON "transaction"("userId", "category", "date");

-- CreateIndex
CREATE UNIQUE INDEX "transaction_accountId_fingerprint_key" ON "transaction"("accountId", "fingerprint");

