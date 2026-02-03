-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "partName" TEXT NOT NULL,
    "partDescription" TEXT,
    "partNumber" TEXT NOT NULL,
    "partCategory" TEXT,
    "hsnCode" TEXT,
    "uom" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "taxRate" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "buyingPrice" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "sellingPrice" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Product_partNumber_key" ON "Product"("partNumber");

-- CreateIndex
CREATE INDEX "Product_createdAt_idx" ON "Product"("createdAt");

-- CreateIndex
CREATE INDEX "Product_partName_idx" ON "Product"("partName");
