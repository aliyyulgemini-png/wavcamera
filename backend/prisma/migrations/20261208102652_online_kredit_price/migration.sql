-- AlterTable
ALTER TABLE "Camera" ADD COLUMN     "online_percentage" DOUBLE PRECISION,
ADD COLUMN     "online_price" INTEGER;

-- CreateTable
CREATE TABLE "StoreSetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "online_percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "credit_percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSetting_pkey" PRIMARY KEY ("id")
);
