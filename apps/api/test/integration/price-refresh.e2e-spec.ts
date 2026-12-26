import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { refreshCardmarketPrices } from '../../src/refresh/price-refresh';

describe('cardmarket price refresh', () => {
  let prisma: PrismaClient;

  beforeAll(() => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL is required');
    }
    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: databaseUrl }),
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('writes a new daily price and keeps the previous day', async () => {
    const card = await prisma.card.findUniqueOrThrow({
      where: { externalId: 'tcgdex:fr:base1-4' },
      include: { variants: true },
    });
    const variant = card.variants.find((item) => item.cardmarketProductId === 273699);
    expect(variant).toBeDefined();
    if (!variant?.cardmarketProductId) {
      return;
    }

    const previous = await prisma.price.findFirstOrThrow({
      where: { cardVariantId: variant.id, currency: 'EUR', provider: { code: 'CARDMARKET' } },
    });
    const before = await prisma.priceHistory.count({
      where: { cardVariantId: variant.id, currency: 'EUR' },
    });

    const result = await refreshCardmarketPrices(prisma, {
      createdAt: '2026-12-24T02:46:47+0100',
      priceGuides: [{ idProduct: variant.cardmarketProductId, trend: 360.5, avg: 370, low: 90 }],
    });

    expect(result.capturedOn).toBe('2026-12-24');
    expect(result.cardPrices).toBeGreaterThan(0);

    const current = await prisma.price.findFirstOrThrow({
      where: { cardVariantId: variant.id, currency: 'EUR', provider: { code: 'CARDMARKET' } },
    });
    expect(current.market.toFixed(2)).toBe('360.50');
    expect(current.capturedOn.toISOString().slice(0, 10)).toBe('2026-12-24');

    const after = await prisma.priceHistory.count({
      where: { cardVariantId: variant.id, currency: 'EUR' },
    });
    expect(after).toBe(before + 1);

    await prisma.price.update({
      where: { id: previous.id },
      data: {
        market: previous.market,
        low: previous.low,
        mid: previous.mid,
        priceBasis: previous.priceBasis,
        capturedOn: previous.capturedOn,
      },
    });
    await prisma.priceHistory.deleteMany({
      where: {
        capturedOn: new Date('2026-12-24T00:00:00.000Z'),
        cardVariant: { cardmarketProductId: variant.cardmarketProductId },
      },
    });
  });
});
