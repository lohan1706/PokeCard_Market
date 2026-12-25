-- AlterTable
ALTER TABLE "Set" ADD COLUMN "cardmarketExpansionId" INTEGER;

-- AlterTable
ALTER TABLE "Card" ALTER COLUMN "number" TYPE VARCHAR(32);

-- AlterTable
ALTER TABLE "CardVariant" ADD COLUMN "cardmarketProductId" INTEGER;

-- AlterTable
ALTER TABLE "Price" ADD COLUMN "priceBasis" VARCHAR(8);

-- AlterTable
ALTER TABLE "PriceHistory" ADD COLUMN "priceBasis" VARCHAR(8);

-- CreateTable
CREATE TABLE "SealedProduct" (
    "id" UUID NOT NULL,
    "cardmarketProductId" INTEGER NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "expansionId" INTEGER,
    "setId" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SealedProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SealedPrice" (
    "id" UUID NOT NULL,
    "sealedProductId" UUID NOT NULL,
    "providerId" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "market" DECIMAL(12,2) NOT NULL,
    "low" DECIMAL(12,2),
    "mid" DECIMAL(12,2),
    "priceBasis" VARCHAR(8) NOT NULL,
    "capturedOn" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SealedPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SealedPriceHistory" (
    "id" UUID NOT NULL,
    "sealedProductId" UUID NOT NULL,
    "providerId" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "market" DECIMAL(12,2) NOT NULL,
    "low" DECIMAL(12,2),
    "mid" DECIMAL(12,2),
    "priceBasis" VARCHAR(8) NOT NULL,
    "capturedOn" DATE NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "SealedPriceHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SealedProduct_cardmarketProductId_key" ON "SealedProduct"("cardmarketProductId");

-- CreateIndex
CREATE INDEX "SealedProduct_setId_idx" ON "SealedProduct"("setId");

-- CreateIndex
CREATE INDEX "SealedProduct_category_idx" ON "SealedProduct"("category");

-- CreateIndex
CREATE INDEX "SealedProduct_name_trgm_idx" ON "SealedProduct" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "SealedPrice_sealedProductId_providerId_currency_key" ON "SealedPrice"("sealedProductId", "providerId", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "SealedPriceHistory_sealedProductId_providerId_currency_capturedOn_key" ON "SealedPriceHistory"("sealedProductId", "providerId", "currency", "capturedOn");

-- CreateIndex
CREATE INDEX "SealedPriceHistory_sealedProductId_capturedOn_idx" ON "SealedPriceHistory"("sealedProductId", "capturedOn" DESC);

-- AddForeignKey
ALTER TABLE "SealedProduct" ADD CONSTRAINT "SealedProduct_setId_fkey" FOREIGN KEY ("setId") REFERENCES "Set"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SealedPrice" ADD CONSTRAINT "SealedPrice_sealedProductId_fkey" FOREIGN KEY ("sealedProductId") REFERENCES "SealedProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SealedPrice" ADD CONSTRAINT "SealedPrice_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "PriceProvider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SealedPriceHistory" ADD CONSTRAINT "SealedPriceHistory_sealedProductId_fkey" FOREIGN KEY ("sealedProductId") REFERENCES "SealedProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SealedPriceHistory" ADD CONSTRAINT "SealedPriceHistory_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "PriceProvider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
