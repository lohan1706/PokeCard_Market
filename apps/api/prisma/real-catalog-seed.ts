import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { PrismaClient } from '../src/generated/prisma/client';

type CatalogPrice = {
  market: string;
  low: string | null;
  mid: string | null;
  basis: 'TREND' | 'AVG' | 'LOW';
};

type CatalogFile = {
  priceGuideCreatedAt: string;
  sets: Array<{
    code: string;
    name: string;
    series: string | null;
    language: string;
    releaseDate: string | null;
    cardCount: number | null;
    cardmarketExpansionId: number | null;
  }>;
  cards: Array<{
    externalId: string;
    setCode: string;
    number: string;
    name: string;
    rarity: string | null;
    supertype: string | null;
    hp: number | null;
    imageUrl: string | null;
    variants: Array<{
      code: string;
      cardmarket: number | null;
      price: CatalogPrice | null;
    }>;
  }>;
  sealed: Array<{
    cardmarketProductId: number;
    name: string;
    category: string;
    expansionId: number;
    setCode: string | null;
    price: CatalogPrice | null;
  }>;
};

export type RealCatalogCounts = {
  sets: number;
  cards: number;
  pricedVariants: number;
  sealed: number;
  pricedSealed: number;
};

const CATALOG_PATH = path.join(__dirname, 'data/real-catalog.json.gz');
const BATCH = 500;

function readCatalog(): CatalogFile {
  const compressed = readFileSync(CATALOG_PATH);
  return JSON.parse(gunzipSync(compressed).toString('utf8')) as CatalogFile;
}

function capturedOn(stamp: string): Date {
  return new Date(`${stamp.slice(0, 10)}T00:00:00.000Z`);
}

async function insertBatches<T>(rows: T[], write: (chunk: T[]) => Promise<unknown>): Promise<void> {
  for (let index = 0; index < rows.length; index += BATCH) {
    await write(rows.slice(index, index + BATCH));
  }
}

async function removeCatalogCards(prisma: PrismaClient, prefix: string): Promise<void> {
  const cards = await prisma.card.findMany({
    where: { externalId: { startsWith: prefix } },
    select: { id: true },
  });
  const ids = cards.map((card) => card.id);
  if (ids.length === 0) {
    return;
  }
  const variants = await prisma.cardVariant.findMany({
    where: { cardId: { in: ids } },
    select: { id: true },
  });
  const variantIds = variants.map((variant) => variant.id);
  if (variantIds.length > 0) {
    await prisma.collectionItem.deleteMany({
      where: { cardVariant: { card: { externalId: { startsWith: prefix } } } },
    });
    await prisma.priceAlert.deleteMany({ where: { cardVariantId: { in: variantIds } } });
    await prisma.watchlistItem.deleteMany({ where: { cardVariantId: { in: variantIds } } });
    await prisma.priceHistory.deleteMany({ where: { cardVariantId: { in: variantIds } } });
    await prisma.price.deleteMany({ where: { cardVariantId: { in: variantIds } } });
    await prisma.cardVariant.deleteMany({ where: { id: { in: variantIds } } });
  }
  await prisma.cardTranslation.deleteMany({ where: { cardId: { in: ids } } });
  await prisma.cardPrinting.deleteMany({ where: { cardId: { in: ids } } });
  await prisma.card.deleteMany({ where: { id: { in: ids } } });
}

export async function seedRealCatalog(prisma: PrismaClient): Promise<RealCatalogCounts> {
  const catalog = readCatalog();
  const day = capturedOn(catalog.priceGuideCreatedAt);

  await prisma.priceProvider.upsert({
    where: { code: 'CARDMARKET' },
    create: {
      code: 'CARDMARKET',
      name: 'Cardmarket',
      baseUrl: 'https://www.cardmarket.com',
      defaultCurrency: 'EUR',
      isActive: true,
    },
    update: {
      name: 'Cardmarket',
      defaultCurrency: 'EUR',
      isActive: true,
    },
  });
  const provider = await prisma.priceProvider.findUniqueOrThrow({ where: { code: 'CARDMARKET' } });

  await removeCatalogCards(prisma, 'demo:');
  await removeCatalogCards(prisma, 'tcgdex:');
  await prisma.collectionItem.deleteMany({ where: { sealedProductId: { not: null } } });
  await prisma.priceAlert.deleteMany({ where: { sealedProductId: { not: null } } });
  await prisma.sealedPriceHistory.deleteMany();
  await prisma.sealedPrice.deleteMany();
  await prisma.sealedProduct.deleteMany();
  await prisma.set.deleteMany({
    where: { code: { in: ['LUM1', 'BRM1'] } },
  });
  await prisma.set.deleteMany({
    where: {
      cards: { none: {} },
      sealedProducts: { none: {} },
      code: { notIn: catalog.sets.map((set) => set.code) },
    },
  });

  const variants = await prisma.variant.findMany();
  const variantIds = new Map(variants.map((variant) => [variant.code, variant.id]));

  for (const set of catalog.sets) {
    await prisma.set.upsert({
      where: { code: set.code },
      create: {
        code: set.code,
        name: set.name,
        series: set.series,
        language: set.language,
        releaseDate: set.releaseDate ? new Date(`${set.releaseDate}T00:00:00.000Z`) : null,
        cardCount: set.cardCount,
        cardmarketExpansionId: set.cardmarketExpansionId,
      },
      update: {
        name: set.name,
        series: set.series,
        language: set.language,
        releaseDate: set.releaseDate ? new Date(`${set.releaseDate}T00:00:00.000Z`) : null,
        cardCount: set.cardCount,
        cardmarketExpansionId: set.cardmarketExpansionId,
      },
    });
  }

  const storedSets = await prisma.set.findMany({ select: { id: true, code: true } });
  const setIds = new Map(storedSets.map((set) => [set.code, set.id]));

  await insertBatches(catalog.cards, (chunk) =>
    prisma.card.createMany({
      data: chunk.map((card) => ({
        setId: setIds.get(card.setCode)!,
        number: card.number,
        name: card.name,
        rarity: card.rarity,
        supertype: card.supertype,
        subtypes: [],
        hp: card.hp,
        imageUrl: card.imageUrl,
        imageLargeUrl: card.imageUrl,
        externalId: card.externalId,
      })),
    }),
  );

  const storedCards = await prisma.card.findMany({
    where: { externalId: { startsWith: 'tcgdex:' } },
    select: { id: true, externalId: true },
  });
  const cardIds = new Map(storedCards.map((card) => [card.externalId, card.id]));

  const variantRows = catalog.cards.flatMap((card) =>
    card.variants.flatMap((variant) => {
      const variantId = variantIds.get(variant.code);
      const cardId = cardIds.get(card.externalId);
      if (!variantId || !cardId) {
        return [];
      }
      return [
        {
          cardId,
          variantId,
          cardmarketProductId: variant.cardmarket,
        },
      ];
    }),
  );
  await insertBatches(variantRows, (chunk) => prisma.cardVariant.createMany({ data: chunk }));

  const storedVariants = await prisma.cardVariant.findMany({
    where: { card: { externalId: { startsWith: 'tcgdex:' } } },
    select: { id: true, cardId: true, variantId: true },
  });
  const variantKey = (cardId: string, variantId: string) => `${cardId}:${variantId}`;
  const cardVariantIds = new Map(
    storedVariants.map((row) => [variantKey(row.cardId, row.variantId), row.id]),
  );

  const priceRows = catalog.cards.flatMap((card) =>
    card.variants.flatMap((variant) => {
      if (!variant.price) {
        return [];
      }
      const cardId = cardIds.get(card.externalId);
      const variantId = variantIds.get(variant.code);
      if (!cardId || !variantId) {
        return [];
      }
      const cardVariantId = cardVariantIds.get(variantKey(cardId, variantId));
      if (!cardVariantId) {
        return [];
      }
      return [
        {
          cardVariantId,
          providerId: provider.id,
          currency: 'EUR',
          conditionCode: 'UNSPECIFIED',
          market: variant.price.market,
          low: variant.price.low,
          mid: variant.price.mid,
          priceBasis: variant.price.basis,
          capturedOn: day,
          externalId: variant.cardmarket ? String(variant.cardmarket) : null,
          sourceUrl: variant.cardmarket
            ? `https://www.cardmarket.com/fr/Pokemon/Products?idProduct=${variant.cardmarket}`
            : null,
        },
      ];
    }),
  );
  await insertBatches(priceRows, (chunk) => prisma.price.createMany({ data: chunk }));
  await insertBatches(priceRows, (chunk) =>
    prisma.priceHistory.createMany({
      data: chunk.map((row) => ({ ...row, isCorrected: false })),
    }),
  );

  await insertBatches(catalog.sealed, (chunk) =>
    prisma.sealedProduct.createMany({
      data: chunk.map((product) => ({
        cardmarketProductId: product.cardmarketProductId,
        name: product.name,
        category: product.category,
        expansionId: product.expansionId,
        setId: product.setCode ? (setIds.get(product.setCode) ?? null) : null,
      })),
    }),
  );
  const storedSealed = await prisma.sealedProduct.findMany({
    select: { id: true, cardmarketProductId: true },
  });
  const sealedIds = new Map(storedSealed.map((row) => [row.cardmarketProductId, row.id]));
  const sealedPrices = catalog.sealed.flatMap((product) => {
    if (!product.price) {
      return [];
    }
    const sealedProductId = sealedIds.get(product.cardmarketProductId);
    if (!sealedProductId) {
      return [];
    }
    return [
      {
        sealedProductId,
        providerId: provider.id,
        currency: 'EUR',
        market: product.price.market,
        low: product.price.low,
        mid: product.price.mid,
        priceBasis: product.price.basis,
        capturedOn: day,
      },
    ];
  });
  await insertBatches(sealedPrices, (chunk) => prisma.sealedPrice.createMany({ data: chunk }));
  await insertBatches(sealedPrices, (chunk) =>
    prisma.sealedPriceHistory.createMany({ data: chunk }),
  );

  return {
    sets: catalog.sets.length,
    cards: catalog.cards.length,
    pricedVariants: priceRows.length,
    sealed: catalog.sealed.length,
    pricedSealed: sealedPrices.length,
  };
}
