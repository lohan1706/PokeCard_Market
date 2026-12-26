import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('deals', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let historyId: string | undefined;
  let sealedHistoryId: string | undefined;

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
    if (historyId) {
      await prisma.priceHistory.deleteMany({ where: { id: historyId } });
    }
    if (sealedHistoryId) {
      await prisma.sealedPriceHistory.deleteMany({ where: { id: sealedHistoryId } });
    }
    await app.close();
  });

  it('lists the biggest card and sealed price drops together', async () => {
    const latestCard = await prisma.priceHistory.findFirstOrThrow({
      where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
      orderBy: { capturedOn: 'desc' },
    });
    const previousCardOn = new Date(latestCard.capturedOn);
    previousCardOn.setUTCDate(previousCardOn.getUTCDate() - 1);
    const createdCard = await prisma.priceHistory.create({
      data: {
        cardVariantId: latestCard.cardVariantId,
        providerId: latestCard.providerId,
        currency: 'EUR',
        conditionCode: latestCard.conditionCode,
        market: Number(latestCard.market) + 10,
        capturedOn: previousCardOn,
        priceBasis: latestCard.priceBasis,
      },
    });
    historyId = createdCard.id;

    const latestSealed = await prisma.sealedPriceHistory.findFirstOrThrow({
      where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
      orderBy: { capturedOn: 'desc' },
    });
    const previousSealedOn = new Date(latestSealed.capturedOn);
    previousSealedOn.setUTCDate(previousSealedOn.getUTCDate() - 1);
    const createdSealed = await prisma.sealedPriceHistory.create({
      data: {
        sealedProductId: latestSealed.sealedProductId,
        providerId: latestSealed.providerId,
        currency: 'EUR',
        market: Number(latestSealed.market) + 5,
        capturedOn: previousSealedOn,
        priceBasis: latestSealed.priceBasis,
      },
    });
    sealedHistoryId = createdSealed.id;

    const response = await request(app.getHttpServer()).get('/api/v1/deals');
    expect(response.status).toBe(200);
    expect(response.body.ready).toBe(true);
    expect(response.body.items.length).toBeGreaterThan(0);
    expect(response.body.items.some((item: { kind: string }) => item.kind === 'card')).toBe(true);
    expect(response.body.items.some((item: { kind: string }) => item.kind === 'sealed')).toBe(true);
    const percents = response.body.items.map((item: { changePercent: string }) =>
      Number(item.changePercent),
    );
    expect(percents.every((value: number) => value < 0)).toBe(true);
    expect(percents).toEqual([...percents].sort((left, right) => left - right));
  });
});
