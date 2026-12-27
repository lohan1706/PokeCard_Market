import type { PrismaClient } from '../generated/prisma/client';
import { referencePrice, sealedReferencePrice } from './reference-price';

const HISTORY_BASE =
  'https://raw.githubusercontent.com/ZyzyThePizi/pokemon-price-data/main/history';
const SHARD_COUNT = 1000;
const MIN_AGE_DAYS = 28;
const TARGET_AGE_DAYS = 30;

export type HistoryRow = [string, number | null, number | null, ...unknown[]];
export type HistoryShard = Record<string, HistoryRow[]>;

export type HistoryBackfillResult = {
  comparedOn: string | null;
  previousOn: string | null;
  cardPrices: number;
  sealedPrices: number;
  skipped: boolean;
};

export function chooseComparisonDay(
  latest: string,
  available: string[],
  minAgeDays = MIN_AGE_DAYS,
  targetAgeDays = TARGET_AGE_DAYS,
): string | null {
  const latestTime = Date.parse(`${latest}T00:00:00.000Z`);
  const targetTime = latestTime - targetAgeDays * 24 * 60 * 60 * 1000;
  const candidates = available.filter((day) => {
    const time = Date.parse(`${day}T00:00:00.000Z`);
    return time < latestTime && latestTime - time >= minAgeDays * 24 * 60 * 60 * 1000;
  });
  if (candidates.length === 0) {
    return null;
  }
  return candidates.sort(
    (left, right) =>
      Math.abs(Date.parse(`${left}T00:00:00.000Z`) - targetTime) -
      Math.abs(Date.parse(`${right}T00:00:00.000Z`) - targetTime),
  )[0]!;
}

export function historyPrice(row: HistoryRow | undefined) {
  if (!row) {
    return null;
  }
  return referencePrice({ trend: row[2], low: row[1], avg: null });
}

async function downloadShard(shard: number): Promise<HistoryShard> {
  const response = await fetch(`${HISTORY_BASE}/${shard}.json`);
  if (!response.ok) {
    throw new Error(`Historique Cardmarket indisponible (${response.status})`);
  }
  return (await response.json()) as HistoryShard;
}

async function loadShards(
  shards: number[],
  provided?: Map<number, HistoryShard>,
): Promise<Map<number, HistoryShard>> {
  if (provided) {
    return provided;
  }
  const loaded = new Map<number, HistoryShard>();
  for (let index = 0; index < shards.length; index += 10) {
    const batch = shards.slice(index, index + 10);
    const pages = await Promise.all(batch.map((shard) => downloadShard(shard)));
    batch.forEach((shard, offset) => loaded.set(shard, pages[offset]!));
  }
  return loaded;
}

function dayValue(value: Date): string {
  return value.toISOString().slice(0, 10);
}

async function insertBatches<T>(rows: T[], write: (chunk: T[]) => Promise<unknown>): Promise<void> {
  for (let index = 0; index < rows.length; index += 500) {
    await write(rows.slice(index, index + 500));
  }
}

export async function backfillLastMonthHistory(
  prisma: PrismaClient,
  provided?: Map<number, HistoryShard>,
): Promise<HistoryBackfillResult> {
  const [cardDays, sealedDays] = await Promise.all([
    prisma.priceHistory.findMany({
      where: { currency: 'EUR' },
      distinct: ['capturedOn'],
      select: { capturedOn: true },
      orderBy: { capturedOn: 'desc' },
    }),
    prisma.sealedPriceHistory.findMany({
      where: { currency: 'EUR' },
      distinct: ['capturedOn'],
      select: { capturedOn: true },
      orderBy: { capturedOn: 'desc' },
    }),
  ]);
  if (!provided && cardDays.length >= 2 && sealedDays.length >= 2) {
    return {
      comparedOn: cardDays[0] ? dayValue(cardDays[0].capturedOn) : null,
      previousOn: cardDays[1] ? dayValue(cardDays[1].capturedOn) : null,
      cardPrices: 0,
      sealedPrices: 0,
      skipped: true,
    };
  }

  const latest = cardDays[0]?.capturedOn ?? sealedDays[0]?.capturedOn;
  if (!latest) {
    return { comparedOn: null, previousOn: null, cardPrices: 0, sealedPrices: 0, skipped: true };
  }

  const variants = await prisma.cardVariant.findMany({
    where: { cardmarketProductId: { not: null } },
    select: { id: true, cardmarketProductId: true },
  });
  const sealed = await prisma.sealedProduct.findMany({
    select: { id: true, cardmarketProductId: true },
  });
  const needed = [
    ...new Set(
      [...variants, ...sealed]
        .map((row) => row.cardmarketProductId)
        .filter((id): id is number => typeof id === 'number')
        .map((id) => id % SHARD_COUNT),
    ),
  ];
  const shards = await loadShards(needed, provided);
  const available = new Set<string>();
  for (const shard of shards.values()) {
    for (const rows of Object.values(shard)) {
      for (const row of rows) {
        available.add(row[0]);
      }
    }
  }
  const previousOn = chooseComparisonDay(dayValue(latest), [...available]);
  if (!previousOn) {
    return {
      comparedOn: dayValue(latest),
      previousOn: null,
      cardPrices: 0,
      sealedPrices: 0,
      skipped: true,
    };
  }

  const provider = await prisma.priceProvider.findUniqueOrThrow({ where: { code: 'CARDMARKET' } });
  const capturedOn = new Date(`${previousOn}T00:00:00.000Z`);
  const cardRows = variants.flatMap((variant) => {
    const productId = variant.cardmarketProductId;
    if (!productId) {
      return [];
    }
    const row = shards
      .get(productId % SHARD_COUNT)
      ?.[String(productId)]?.find((entry) => entry[0] === previousOn);
    const price = historyPrice(row);
    if (!price) {
      return [];
    }
    return [
      {
        cardVariantId: variant.id,
        providerId: provider.id,
        currency: 'EUR',
        conditionCode: 'UNSPECIFIED',
        market: price.market,
        low: price.low,
        mid: price.mid,
        priceBasis: price.basis,
        capturedOn,
        externalId: String(productId),
        sourceUrl: `https://www.cardmarket.com/fr/Pokemon/Products?idProduct=${productId}`,
        isCorrected: false,
      },
    ];
  });
  const sealedRows = sealed.flatMap((product) => {
    const row = shards
      .get(product.cardmarketProductId % SHARD_COUNT)
      ?.[String(product.cardmarketProductId)]?.find((entry) => entry[0] === previousOn);
    const price = row ? sealedReferencePrice({ trend: row[2], low: row[1], avg: null }) : null;
    if (!price) {
      return [];
    }
    return [
      {
        sealedProductId: product.id,
        providerId: provider.id,
        currency: 'EUR',
        market: price.market,
        low: price.low,
        mid: price.mid,
        priceBasis: price.basis,
        capturedOn,
      },
    ];
  });

  await insertBatches(cardRows, (chunk) =>
    prisma.priceHistory.createMany({ data: chunk, skipDuplicates: true }),
  );
  await insertBatches(sealedRows, (chunk) =>
    prisma.sealedPriceHistory.createMany({ data: chunk, skipDuplicates: true }),
  );

  return {
    comparedOn: dayValue(latest),
    previousOn,
    cardPrices: cardRows.length,
    sealedPrices: sealedRows.length,
    skipped: false,
  };
}
