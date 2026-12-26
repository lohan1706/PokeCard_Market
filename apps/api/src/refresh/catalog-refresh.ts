import { execFile } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import type { PrismaClient } from '../generated/prisma/client';

const execFileAsync = promisify(execFile);

type CatalogFile = {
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
    variants: Array<{ code: string; cardmarket: number | null }>;
  }>;
  sealed: Array<{
    cardmarketProductId: number;
    name: string;
    category: string;
    expansionId: number;
    setCode: string | null;
  }>;
};

export type CatalogRefreshResult = {
  sets: number;
  cardsAdded: number;
  sealedAdded: number;
};

async function readCatalog(file: string): Promise<CatalogFile> {
  const compressed = await readFile(file);
  return JSON.parse(gunzipSync(compressed).toString('utf8')) as CatalogFile;
}

export async function refreshCatalog(prisma: PrismaClient): Promise<CatalogRefreshResult> {
  const output = path.join('/tmp', 'pokecard-real-catalog.json.gz');
  await execFileAsync(process.execPath, ['scripts/build-real-catalog.mjs'], {
    cwd: process.cwd(),
    env: { ...process.env, CATALOG_REFRESH: 'true', CATALOG_OUT: output },
    timeout: 10 * 60 * 1000,
  });
  const catalog = await readCatalog(output);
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
  const existingCards = await prisma.card.findMany({
    where: { externalId: { startsWith: 'tcgdex:' } },
    select: { externalId: true, imageUrl: true },
  });
  const knownCards = new Map(existingCards.map((card) => [card.externalId, card.imageUrl]));
  const missingCards = catalog.cards.filter((card) => !knownCards.has(card.externalId));
  const imageUpdates = catalog.cards.filter(
    (card) => knownCards.has(card.externalId) && knownCards.get(card.externalId) !== card.imageUrl,
  );
  for (let index = 0; index < imageUpdates.length; index += 200) {
    const chunk = imageUpdates.slice(index, index + 200);
    await prisma.$transaction(
      chunk.map((card) =>
        prisma.card.updateMany({
          where: { externalId: card.externalId },
          data: { imageUrl: card.imageUrl, imageLargeUrl: card.imageUrl },
        }),
      ),
    );
  }

  for (const card of missingCards) {
    const setId = setIds.get(card.setCode);
    if (!setId) {
      continue;
    }
    const created = await prisma.card.create({
      data: {
        setId,
        number: card.number,
        name: card.name,
        rarity: card.rarity,
        supertype: card.supertype,
        subtypes: [],
        hp: card.hp,
        imageUrl: card.imageUrl,
        imageLargeUrl: card.imageUrl,
        externalId: card.externalId,
      },
    });
    for (const variant of card.variants) {
      const variantId = variantIds.get(variant.code);
      if (!variantId) {
        continue;
      }
      await prisma.cardVariant.create({
        data: {
          cardId: created.id,
          variantId,
          cardmarketProductId: variant.cardmarket,
        },
      });
    }
  }

  const existingSealed = await prisma.sealedProduct.findMany({
    select: { cardmarketProductId: true },
  });
  const knownSealed = new Set(existingSealed.map((product) => product.cardmarketProductId));
  const missingSealed = catalog.sealed.filter(
    (product) => !knownSealed.has(product.cardmarketProductId),
  );
  for (const product of missingSealed) {
    await prisma.sealedProduct.create({
      data: {
        cardmarketProductId: product.cardmarketProductId,
        name: product.name,
        category: product.category,
        expansionId: product.expansionId,
        setId: product.setCode ? (setIds.get(product.setCode) ?? null) : null,
      },
    });
  }

  return {
    sets: catalog.sets.length,
    cardsAdded: missingCards.length,
    sealedAdded: missingSealed.length,
  };
}
