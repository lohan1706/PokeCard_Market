import type { PrismaClient } from '../generated/prisma/client';
import { referencePrice, sealedReferencePrice } from './reference-price';

function fromStored(market: string, low: string | null, mid: string | null, basis: string | null) {
  if (basis === 'AVG') {
    return referencePrice({
      trend: null,
      avg: Number(market),
      low: low ? Number(low) : null,
    });
  }
  if (basis === 'LOW') {
    return referencePrice({ trend: null, avg: null, low: Number(market) });
  }
  return referencePrice({
    trend: Number(market),
    avg: mid ? Number(mid) : null,
    low: low ? Number(low) : null,
  });
}

export async function repairStoredPrices(prisma: PrismaClient): Promise<{
  cards: number;
  sealed: number;
  removedSealed: number;
}> {
  let cards = 0;
  const cardPrices = await prisma.price.findMany({ where: { currency: 'EUR' } });
  for (const row of cardPrices) {
    const next = fromStored(
      row.market.toFixed(2),
      row.low?.toFixed(2) ?? null,
      row.mid?.toFixed(2) ?? null,
      row.priceBasis,
    );
    if (!next || next.market === row.market.toFixed(2)) {
      continue;
    }
    await prisma.price.update({
      where: { id: row.id },
      data: { market: next.market, priceBasis: next.basis },
    });
    cards += 1;
  }

  const cardHistory = await prisma.priceHistory.findMany({ where: { currency: 'EUR' } });
  for (const row of cardHistory) {
    const next = fromStored(
      row.market.toFixed(2),
      row.low?.toFixed(2) ?? null,
      row.mid?.toFixed(2) ?? null,
      row.priceBasis,
    );
    if (!next || next.market === row.market.toFixed(2)) {
      continue;
    }
    await prisma.priceHistory.update({
      where: { id: row.id },
      data: { market: next.market, priceBasis: next.basis, isCorrected: true },
    });
  }

  let sealed = 0;
  let removedSealed = 0;
  const sealedPrices = await prisma.sealedPrice.findMany({ where: { currency: 'EUR' } });
  for (const row of sealedPrices) {
    const next = sealedReferencePrice({
      trend: row.priceBasis === 'TREND' ? Number(row.market) : null,
      avg: row.mid ? Number(row.mid) : row.priceBasis === 'AVG' ? Number(row.market) : null,
      low: row.low ? Number(row.low) : row.priceBasis === 'LOW' ? Number(row.market) : null,
    });
    if (!next) {
      await prisma.sealedPrice.delete({ where: { id: row.id } });
      removedSealed += 1;
      continue;
    }
    if (next.market !== row.market.toFixed(2) || next.basis !== row.priceBasis) {
      await prisma.sealedPrice.update({
        where: { id: row.id },
        data: { market: next.market, priceBasis: next.basis },
      });
      sealed += 1;
    }
  }

  const sealedHistory = await prisma.sealedPriceHistory.findMany({ where: { currency: 'EUR' } });
  for (const row of sealedHistory) {
    const next = sealedReferencePrice({
      trend: row.priceBasis === 'TREND' ? Number(row.market) : null,
      avg: row.mid ? Number(row.mid) : row.priceBasis === 'AVG' ? Number(row.market) : null,
      low: row.low ? Number(row.low) : row.priceBasis === 'LOW' ? Number(row.market) : null,
    });
    if (!next) {
      await prisma.sealedPriceHistory.delete({ where: { id: row.id } });
      continue;
    }
    if (next.market !== row.market.toFixed(2) || next.basis !== row.priceBasis) {
      await prisma.sealedPriceHistory.update({
        where: { id: row.id },
        data: { market: next.market, priceBasis: next.basis },
      });
    }
  }

  return { cards, sealed, removedSealed };
}
