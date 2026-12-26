import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';
import { runSeed } from '../../prisma/seed';

describe('demo seed', () => {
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

  it('loads the real catalog twice without duplicating prices', async () => {
    const first = await runSeed();
    const historyAfterFirst = await prisma.priceHistory.count({
      where: { provider: { code: 'CARDMARKET' } },
    });
    const second = await runSeed();
    const historyAfterSecond = await prisma.priceHistory.count({
      where: { provider: { code: 'CARDMARKET' } },
    });

    expect(second.cards).toBe(first.cards);
    expect(first.users).toBe(3);
    expect(first.sets).toBeGreaterThan(200);
    expect(first.cards).toBeGreaterThan(20000);
    expect(first.sealed).toBeGreaterThan(1000);
    expect(historyAfterSecond).toBe(historyAfterFirst);
    expect(await prisma.set.count({ where: { code: { in: ['LUM1', 'BRM1'] } } })).toBe(0);

    const card = await prisma.card.findUniqueOrThrow({
      where: { externalId: 'tcgdex:fr:base1-4' },
    });
    expect(card.name).toBe('Dracaufeu');
    const prices = await prisma.price.findMany({
      where: { cardVariant: { cardId: card.id }, currency: 'EUR' },
    });
    expect(prices.length).toBeGreaterThan(0);
    const current = prices[0];
    if (!current) {
      throw new Error('Prix Cardmarket absent pour Dracaufeu');
    }
    const latestHistory = await prisma.priceHistory.findFirstOrThrow({
      where: { cardVariantId: current.cardVariantId, currency: 'EUR' },
      orderBy: { capturedOn: 'desc' },
    });
    expect(latestHistory.market.toString()).toBe(current.market.toString());
  }, 600000);
});
