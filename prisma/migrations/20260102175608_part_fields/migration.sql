-- AlterTable
ALTER TABLE "Part" ADD COLUMN     "description" TEXT,
ADD COLUMN     "quantity" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "unit" TEXT;
