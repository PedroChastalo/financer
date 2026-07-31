-- AlterTable
ALTER TABLE "finance_account" ADD COLUMN     "pluggyAccountId" TEXT,
ADD COLUMN     "pluggyItemId" TEXT,
ADD COLUMN     "pluggyLastSyncAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "finance_account_pluggyAccountId_key" ON "finance_account"("pluggyAccountId");

