ALTER TABLE "CollectionItem" ALTER COLUMN "cardVariantId" DROP NOT NULL;
ALTER TABLE "CollectionItem" ALTER COLUMN "conditionId" DROP NOT NULL;
ALTER TABLE "CollectionItem" ADD COLUMN "sealedProductId" UUID;

DROP INDEX "CollectionItem_collectionId_cardVariantId_conditionId_key";

CREATE INDEX "CollectionItem_sealedProductId_idx" ON "CollectionItem"("sealedProductId");

CREATE UNIQUE INDEX "CollectionItem_card_condition_key"
  ON "CollectionItem"("collectionId", "cardVariantId", "conditionId")
  WHERE "cardVariantId" IS NOT NULL;

CREATE UNIQUE INDEX "CollectionItem_sealed_key"
  ON "CollectionItem"("collectionId", "sealedProductId")
  WHERE "sealedProductId" IS NOT NULL;

ALTER TABLE "CollectionItem"
  ADD CONSTRAINT "CollectionItem_sealedProductId_fkey"
  FOREIGN KEY ("sealedProductId") REFERENCES "SealedProduct"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "CollectionItem"
  ADD CONSTRAINT "CollectionItem_kind_check"
  CHECK (
    (
      "cardVariantId" IS NOT NULL
      AND "conditionId" IS NOT NULL
      AND "sealedProductId" IS NULL
    )
    OR (
      "sealedProductId" IS NOT NULL
      AND "cardVariantId" IS NULL
      AND "conditionId" IS NULL
    )
  );
