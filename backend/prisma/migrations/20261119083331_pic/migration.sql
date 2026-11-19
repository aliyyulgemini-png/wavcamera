-- CreateEnum
CREATE TYPE "RemitType" AS ENUM ('CASH', 'TRANSFER');

-- AlterTable
ALTER TABLE "DailyReport" ADD COLUMN     "userId" TEXT;

-- AddForeignKey
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
