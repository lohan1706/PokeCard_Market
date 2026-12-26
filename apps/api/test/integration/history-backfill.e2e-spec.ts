import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { backfillLastMonthHistory } from '../../src/refresh/history-backfill';

describe('history backfill', () => {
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
    await prisma.priceHistory.deleteMany({
      where: { capturedOn: new Date('2026-11-26T00:00:00.000Z'), market: '333.72' },
    });
    await prisma.sealedPriceHistory.deleteMany({
      where: { capturedOn: new Date('2026-11-26T00:00:00.000Z'), market: '119.22' },
    });
    await prisma.$disconnect();
  });

  it('stores a real previous-month reading without changing current prices', async () => {
    const variant = await prisma.cardVariant.findFirstOrThrow({
      where: { cardmarketProductId: 273699 },
    });
    const sealed = await prisma.sealedProduct.findFirstOrThrow({
      where: { cardmarketProductId: 860574 },
    });
    const currentCard = await prisma.price.findFirstOrThrow({
      where: { cardVariantId: variant.id, currency: 'EUR' },
    });

    const shards = new Map<number, Record<string, Array<[string, number, number]>>>([
      [273699 % 1000, { '273699': [['2026-11-26', 80, 333.72]] }],
      [860574 % 1000, { '860574': [['2026-11-26', 70, 119.22]] }],
    ]);
    const result = await backfillLastMonthHistory(prisma, shards);

    expect(result.skipped).toBe(false);
    expect(result.previousOn).toBe('2026-11-26');
    const cardHistory = await prisma.priceHistory.findFirstOrThrow({
      where: {
        cardVariantId: variant.id,
        capturedOn: new Date('2026-11-26T00:00:00.000Z'),
      },
    });
    const sealedHistory = await prisma.sealedPriceHistory.findFirstOrThrow({
      where: {
        sealedProductId: sealed.id,
        capturedOn: new Date('2026-11-26T00:00:00.000Z'),
      },
    });
    expect(cardHistory.market.toFixed(2)).toBe('333.72');
    expect(sealedHistory.market.toFixed(2)).toBe('119.22');
    const unchanged = await prisma.price.findFirstOrThrow({
      where: { id: currentCard.id },
    });
    expect(unchanged.market.toFixed(2)).toBe(currentCard.market.toFixed(2));
  });
});
