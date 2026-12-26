import type { PrismaClient } from '../generated/prisma/client';
import { referencePrice, sealedReferencePrice } from './reference-price';

const PRICE_GUIDE_URL =
  'https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json';
const HISTORY_BASE =
  'https://raw.githubusercontent.com/ZyzyThePizi/pokemon-price-data/main/history';

type GuideRow = {
  idProduct: number;
  trend?: number | null;
  avg?: number | null;
  low?: number | null;
};

type HistoryRow = [string, number | null, number | null, ...unknown[]];

async function downloadGuide(): Promise<Map<number, GuideRow>> {
  const response = await fetch(PRICE_GUIDE_URL);
  if (!response.ok) {
    throw new Error(`Guide Cardmarket indisponible (${response.status})`);
  }
  const file = (await response.json()) as { priceGuides: GuideRow[] };
  return new Map(file.priceGuides.map((row) => [row.idProduct, row]));
}

async function loadHistory(productIds: number[]): Promise<Map<number, HistoryRow[]>> {
  const shards = [...new Set(productIds.map((id) => id % 1000))];
  const history = new Map<number, HistoryRow[]>();
  for (let index = 0; index < shards.length; index += 10) {
    const batch = shards.slice(index, index + 10);
    const pages = await Promise.all(
      batch.map(async (shard) => {
        const response = await fetch(`${HISTORY_BASE}/${shard}.json`);
        if (!response.ok) {
          throw new Error(`Historique Cardmarket indisponible (${response.status})`);
        }
        return (await response.json()) as Record<string, HistoryRow[]>;
      }),
    );
    for (const page of pages) {
      for (const [id, rows] of Object.entries(page)) {
        history.set(Number(id), rows);
      }
    }
  }
  return history;
}

function historyGuide(rows: HistoryRow[] | undefined, day: string): GuideRow | undefined {
  const row = rows?.find((entry) => entry[0] === day);
  if (!row) {
    return undefined;
  }
  return { idProduct: 0, trend: row[2], low: row[1], avg: null };
}

export async function repairStoredPrices(prisma: PrismaClient): Promise<{
  cards: number;
  sealed: number;
  removedSealed: number;
}> {
  const guide = await downloadGuide();
  const variants = await prisma.cardVariant.findMany({
    where: { cardmarketProductId: { not: null } },
    select: { id: true, cardmarketProductId: true },
  });
  const sealed = await prisma.sealedProduct.findMany({
    select: { id: true, cardmarketProductId: true },
  });
  const productIds = [
    ...variants.map((row) => row.cardmarketProductId),
    ...sealed.map((row) => row.cardmarketProductId),
  ].filter((id): id is number => typeof id === 'number');
  const history = await loadHistory(productIds);

  let cards = 0;
  for (const variant of variants) {
    const productId = variant.cardmarketProductId;
    if (!productId) {
      continue;
    }
    const price = referencePrice(guide.get(productId));
    if (!price) {
      continue;
    }
    const current = await prisma.price.findFirst({
      where: { cardVariantId: variant.id, currency: 'EUR' },
    });
    if (current && current.market.toFixed(2) !== price.market) {
      await prisma.price.update({
        where: { id: current.id },
        data: {
          market: price.market,
          low: price.low,
          mid: price.mid,
          priceBasis: price.basis,
        },
      });
      cards += 1;
    }
    const rows = await prisma.priceHistory.findMany({
      where: { cardVariantId: variant.id, currency: 'EUR' },
    });
    for (const row of rows) {
      const day = row.capturedOn.toISOString().slice(0, 10);
      const archived = historyGuide(history.get(productId), day);
      const next = archived ? referencePrice(archived) : null;
      if (!next || next.market === row.market.toFixed(2)) {
        continue;
      }
      await prisma.priceHistory.update({
        where: { id: row.id },
        data: {
          market: next.market,
          low: next.low,
          mid: next.mid,
          priceBasis: next.basis,
          isCorrected: true,
        },
      });
    }
  }

  let sealedUpdated = 0;
  let removedSealed = 0;
  const provider = await prisma.priceProvider.findUniqueOrThrow({ where: { code: 'CARDMARKET' } });
  for (const product of sealed) {
    const price = sealedReferencePrice(guide.get(product.cardmarketProductId));
    const current = await prisma.sealedPrice.findFirst({
      where: { sealedProductId: product.id, currency: 'EUR' },
    });
    if (!price) {
      if (current) {
        await prisma.sealedPrice.delete({ where: { id: current.id } });
        removedSealed += 1;
      }
    } else if (!current) {
      await prisma.sealedPrice.create({
        data: {
          sealedProductId: product.id,
          providerId: provider.id,
          currency: 'EUR',
          market: price.market,
          low: price.low,
          mid: price.mid,
          priceBasis: price.basis,
          capturedOn: new Date(),
        },
      });
      sealedUpdated += 1;
    } else if (current.market.toFixed(2) !== price.market) {
      await prisma.sealedPrice.update({
        where: { id: current.id },
        data: {
          market: price.market,
          low: price.low,
          mid: price.mid,
          priceBasis: price.basis,
        },
      });
      sealedUpdated += 1;
    }

    const rows = await prisma.sealedPriceHistory.findMany({
      where: { sealedProductId: product.id, currency: 'EUR' },
    });
    for (const row of rows) {
      const day = row.capturedOn.toISOString().slice(0, 10);
      const archived = historyGuide(history.get(product.cardmarketProductId), day);
      const next = archived
        ? sealedReferencePrice(archived)
        : sealedReferencePrice(guide.get(product.cardmarketProductId));
      if (!next) {
        await prisma.sealedPriceHistory.delete({ where: { id: row.id } });
        continue;
      }
      if (next.market !== row.market.toFixed(2)) {
        await prisma.sealedPriceHistory.update({
          where: { id: row.id },
          data: {
            market: next.market,
            low: next.low,
            mid: next.mid,
            priceBasis: next.basis,
          },
        });
      }
    }

    const currentPrice = await prisma.sealedPrice.findFirst({
      where: { sealedProductId: product.id, currency: 'EUR' },
    });
    if (currentPrice) {
      await prisma.sealedPriceHistory.updateMany({
        where: {
          sealedProductId: product.id,
          currency: 'EUR',
          capturedOn: currentPrice.capturedOn,
        },
        data: {
          market: currentPrice.market,
          low: currentPrice.low,
          mid: currentPrice.mid,
          priceBasis: currentPrice.priceBasis,
        },
      });
    }
  }

  return { cards, sealed: sealedUpdated, removedSealed };
}
