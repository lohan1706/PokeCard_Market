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

async function readSingles(): Promise<Map<number, string>> {
  const file = path.join(process.env.CATALOG_CACHE ?? '/tmp/pcm-data', 'singles.json');
  const parsed = JSON.parse(await readFile(file, 'utf8')) as {
    products: Array<{ idProduct: number; name: string }>;
  };
  return new Map(parsed.products.map((product) => [product.idProduct, product.name]));
}

export async function refreshCatalog(prisma: PrismaClient): Promise<CatalogRefreshResult> {
  const output = path.join('/tmp', 'pokecard-real-catalog.json.gz');
  await execFileAsync(process.execPath, ['scripts/build-real-catalog.mjs'], {
    cwd: process.cwd(),
    env: { ...process.env, CATALOG_REFRESH: 'true', CATALOG_OUT: output },
    timeout: 10 * 60 * 1000,
  });
  const catalog = await readCatalog(output);
  const productNames = await readSingles();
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
    select: {
      id: true,
      externalId: true,
      imageUrl: true,
      number: true,
      set: { select: { code: true } },
      variants: {
        select: {
          id: true,
          cardmarketProductId: true,
          variant: { select: { code: true } },
        },
      },
    },
  });
  const knownCards = new Map(existingCards.map((card) => [card.externalId, card]));
  const missingCards = catalog.cards.filter((card) => !knownCards.has(card.externalId));
  const correctedIdsBySet = new Map<string, Map<number, Set<string>>>();
  for (const card of catalog.cards) {
    for (const variant of card.variants) {
      if (!variant.cardmarket) {
        continue;
      }
      const setIds = correctedIdsBySet.get(card.setCode) ?? new Map<number, Set<string>>();
      const owners = setIds.get(variant.cardmarket) ?? new Set<string>();
      owners.add(card.number);
      setIds.set(variant.cardmarket, owners);
      correctedIdsBySet.set(card.setCode, setIds);
    }
  }
  const mappingUpdates: Array<{ id: string; cardmarketProductId: number | null }> = [];
  for (const card of catalog.cards) {
    const stored = knownCards.get(card.externalId);
    if (!stored) {
      continue;
    }
    for (const variant of card.variants) {
      const current = stored.variants.find((item) => item.variant.code === variant.code);
      if (!current || current.cardmarketProductId === variant.cardmarket) {
        continue;
      }
      const currentName = current.cardmarketProductId
        ? productNames.get(current.cardmarketProductId)
        : undefined;
      const nextName = variant.cardmarket ? productNames.get(variant.cardmarket) : undefined;
      const owners = current.cardmarketProductId
        ? correctedIdsBySet.get(card.setCode)?.get(current.cardmarketProductId)
        : undefined;
      const claimedByOtherCard = Boolean(
        owners && [...owners].some((number) => number !== card.number),
      );
      if (currentName && nextName && currentName === nextName && !claimedByOtherCard) {
        continue;
      }
      mappingUpdates.push({ id: current.id, cardmarketProductId: variant.cardmarket });
    }
  }
  for (let index = 0; index < mappingUpdates.length; index += 200) {
    const chunk = mappingUpdates.slice(index, index + 200);
    await prisma.$transaction(
      chunk.map((row) =>
        prisma.cardVariant.update({
          where: { id: row.id },
          data: { cardmarketProductId: row.cardmarketProductId },
        }),
      ),
    );
  }
  const imageUpdates = catalog.cards.filter((card) => {
    const stored = knownCards.get(card.externalId);
    return Boolean(stored) && stored?.imageUrl !== card.imageUrl;
  });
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
