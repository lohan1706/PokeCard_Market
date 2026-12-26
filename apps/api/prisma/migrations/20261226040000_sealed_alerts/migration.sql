ALTER TABLE "PriceAlert" ALTER COLUMN "cardVariantId" DROP NOT NULL;
ALTER TABLE "PriceAlert" ADD COLUMN "sealedProductId" UUID;

DROP INDEX "PriceAlert_userId_cardVariantId_direction_currency_threshol_key";

CREATE UNIQUE INDEX "PriceAlert_card_key"
  ON "PriceAlert"("userId", "cardVariantId", "direction", "currency", "threshold")
  WHERE "cardVariantId" IS NOT NULL;

CREATE UNIQUE INDEX "PriceAlert_sealed_key"
  ON "PriceAlert"("userId", "sealedProductId", "direction", "currency", "threshold")
  WHERE "sealedProductId" IS NOT NULL;

CREATE INDEX "PriceAlert_isActive_sealedProductId_idx" ON "PriceAlert"("isActive", "sealedProductId");

ALTER TABLE "PriceAlert"
  ADD CONSTRAINT "PriceAlert_sealedProductId_fkey"
  FOREIGN KEY ("sealedProductId") REFERENCES "SealedProduct"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PriceAlert"
  ADD CONSTRAINT "PriceAlert_target_check"
  CHECK (
    ("cardVariantId" IS NOT NULL AND "sealedProductId" IS NULL)
    OR ("cardVariantId" IS NULL AND "sealedProductId" IS NOT NULL)
  );
