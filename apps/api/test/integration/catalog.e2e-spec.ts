import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('catalog', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  it('lists, filters, sorts and paginates without a query per card', async () => {
    const queryRaw = jest.spyOn(prisma, '$queryRaw');
    const findMany = jest.spyOn(prisma.card, 'findMany');

    const page = await request(app.getHttpServer()).get(
      '/api/v1/cards?pageSize=4&sort=number&direction=asc',
    );

    expect(page.status).toBe(200);
    expect(page.body.total).toBeGreaterThanOrEqual(9);
    expect(page.body.pageCount).toBe(Math.ceil(page.body.total / 4));
    expect(page.body.items).toHaveLength(4);
    expect(page.body.total).toBeGreaterThan(1000);
    expect(page.body.items[0].market === null || page.body.items[0].market.currency === 'EUR').toBe(
      true,
    );
    expect(queryRaw).toHaveBeenCalledTimes(2);
    expect(findMany).toHaveBeenCalledTimes(1);
    queryRaw.mockRestore();
    findMany.mockRestore();

    const search = await request(app.getHttpServer()).get('/api/v1/cards').query({
      name: 'Dracaufeu',
      set: 'base1',
    });
    expect(search.body.total).toBe(1);
    expect(search.body.items[0].name).toBe('Dracaufeu');
    expect(search.body.items[0].market.currency).toBe('EUR');

    const combined = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: 'base1',
      name: 'Dracaufeu',
      language: 'fr',
      variant: 'HOLO',
    });
    expect(combined.body.items.map((item: { name: string }) => item.name)).toEqual(['Dracaufeu']);

    const reverse = await request(app.getHttpServer())
      .get('/api/v1/cards')
      .query({ variant: 'REVERSE', pageSize: 1 });
    expect(reverse.body.total).toBeGreaterThan(0);

    const japanese = await request(app.getHttpServer())
      .get('/api/v1/cards')
      .query({ language: 'ja' });
    expect(japanese.body.total).toBeGreaterThan(0);

    const base = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: 'base1',
      language: 'fr',
      sort: 'number',
      direction: 'asc',
      pageSize: 3,
    });
    expect(base.body.total).toBe(102);
    expect(base.body.items).toHaveLength(3);
    expect(base.body.items[0].set.code).toBe('base1');

    const allBase = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: 'base1',
      pageSize: 1,
    });
    expect(allBase.body.total).toBeGreaterThan(102);

    const prices = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: 'base1',
      language: 'fr',
      sort: 'price',
      direction: 'asc',
      pageSize: 8,
    });
    const amounts = prices.body.items.map((item: { market: { amount: string } | null }) =>
      Number(item.market?.amount),
    );
    const sorted = [...amounts].sort((left, right) => left - right);
    expect(amounts).toEqual(sorted);

    const invalid = await request(app.getHttpServer()).get('/api/v1/cards').query({ sort: 'drop' });
    expect(invalid.status).toBe(400);
  });

  it('returns one card with its variants and rejects an unknown id', async () => {
    const findUnique = jest.spyOn(prisma.card, 'findUnique');
    const listed = await request(app.getHttpServer())
      .get('/api/v1/cards')
      .query({ name: 'Dracaufeu', set: 'base1' });
    const id = listed.body.items[0].id as string;

    const detail = await request(app.getHttpServer()).get(`/api/v1/cards/${id}`);
    expect(detail.status).toBe(200);
    expect(detail.body.name).toBe('Dracaufeu');
    expect(detail.body.variants).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'HOLO', currency: 'EUR' })]),
    );
    const holo = detail.body.variants.find((variant: { code: string }) => variant.code === 'HOLO');
    const nearMint = holo.conditions.find((condition: { code: string }) => condition.code === 'NM');
    const poor = holo.conditions.find((condition: { code: string }) => condition.code === 'PO');
    expect(Number(poor.amount)).toBeLessThan(Number(nearMint.amount));

    const reference = await request(app.getHttpServer()).get('/api/v1/cards').query({
      name: 'Dracaufeu',
      set: 'base1',
    });
    const worn = await request(app.getHttpServer()).get('/api/v1/cards').query({
      name: 'Dracaufeu',
      set: 'base1',
      condition: 'PO',
    });
    expect(Number(worn.body.items[0].market.amount)).toBeLessThan(
      Number(reference.body.items[0].market.amount),
    );
    expect(findUnique).toHaveBeenCalledTimes(1);
    findUnique.mockRestore();

    const missing = await request(app.getHttpServer()).get(
      '/api/v1/cards/00000000-0000-4000-8000-000000000000',
    );
    expect(missing.status).toBe(404);

    const filters = await request(app.getHttpServer()).get('/api/v1/cards/filters');
    expect(filters.status).toBe(200);
    expect(filters.body.sets.map((set: { code: string }) => set.code)).toEqual(
      expect.arrayContaining(['base1']),
    );
    expect(filters.body.sets.map((set: { code: string }) => set.code)).not.toContain('LUM1');
    expect(filters.body.sets.map((set: { code: string }) => set.code)).not.toContain('BRM1');
    expect(filters.body.variants.map((variant: { code: string }) => variant.code)).toContain(
      'REVERSE',
    );
    expect(filters.body.languages).toContain('fr');
    expect(filters.body.sets.filter((set: { name: string }) => set.name === '151')).toHaveLength(1);
    expect(filters.body.sets.map((set: { code: string }) => set.code)).toContain('sv03.5');
    expect(filters.body.sets.map((set: { code: string }) => set.code)).not.toContain('en-sv03.5');

    const french151 = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: 'sv03.5',
      language: 'fr',
      sort: 'name',
      pageSize: 1,
    });
    expect(french151.body.items[0].name).toBe('Abo');
    expect(french151.body.items[0].set.language).toBe('fr');

    const english151 = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: 'sv03.5',
      language: 'en',
      sort: 'name',
      pageSize: 1,
    });
    expect(english151.body.items[0].name).toBe('Abra');
    expect(english151.body.items[0].set.language).toBe('en');

    const anniversary = filters.body.sets.find(
      (set: { name: string }) => set.name === '30th Celebration',
    ) as { code: string } | undefined;
    expect(anniversary?.code).toBe('30th');
    const anniversaryCards = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: anniversary?.code,
      pageSize: 1,
    });
    expect(anniversaryCards.body.total).toBeGreaterThan(0);
    const anniversaryByJapaneseKey = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: 'M6a',
      pageSize: 1,
    });
    expect(anniversaryByJapaneseKey.body.total).toBe(anniversaryCards.body.total);
    const anniversaryByName = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: '30th Celebration',
      pageSize: 1,
    });
    expect(anniversaryByName.body.total).toBe(anniversaryCards.body.total);

    const frenchDescending = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: '30th',
      language: 'fr',
      sort: 'price',
      direction: 'desc',
      pageSize: 1,
    });
    expect(frenchDescending.body.items[0].name).toBe('Mew');

    const reprints = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: '30th',
      language: 'fr',
      name: 'Dracaufeu',
    });
    expect(reprints.body.items.map((item: { name: string }) => item.name)).toContain('Dracaufeu');
    const classicOnly = await request(app.getHttpServer()).get('/api/v1/cards').query({
      set: '30th-c',
      language: 'fr',
      pageSize: 1,
    });
    expect(classicOnly.body.total).toBe(30);
  });

  it('can use the trigram and rarity indexes when a sequential scan is disabled', async () => {
    const plan = await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET LOCAL enable_seqscan = off');
      const namePlan = await tx.$queryRaw<Array<{ 'QUERY PLAN': unknown }>>`
        EXPLAIN (FORMAT JSON)
        SELECT c.id FROM "Card" c WHERE c.name ILIKE ${'%lum%'}
      `;
      const rarityPlan = await tx.$queryRaw<Array<{ 'QUERY PLAN': unknown }>>`
        EXPLAIN (FORMAT JSON)
        SELECT c.id FROM "Card" c WHERE c.rarity = ${'Common'}
      `;
      return {
        name: JSON.stringify(namePlan),
        rarity: JSON.stringify(rarityPlan),
      };
    });

    expect(plan.name).toContain('Card_name_trgm_idx');
    expect(plan.rarity).toContain('Card_rarity_idx');
  });
});
