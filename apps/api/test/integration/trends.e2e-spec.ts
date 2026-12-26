import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('trends', () => {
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

  it('returns card rises and falls between the last two price days', async () => {
    const latest = await prisma.priceHistory.findFirstOrThrow({
      where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
      orderBy: { capturedOn: 'desc' },
    });
    const previousOn = new Date(latest.capturedOn);
    previousOn.setUTCDate(previousOn.getUTCDate() - 1);
    const created = await prisma.priceHistory.create({
      data: {
        cardVariantId: latest.cardVariantId,
        providerId: latest.providerId,
        currency: 'EUR',
        conditionCode: latest.conditionCode,
        market: Number(latest.market) + 10,
        capturedOn: previousOn,
        priceBasis: latest.priceBasis,
      },
    });
    historyId = created.id;

    const response = await request(app.getHttpServer()).get('/api/v1/trends');
    expect(response.status).toBe(200);
    expect(response.body.cards.comparedOn).toBeTruthy();
    expect(response.body.cards.previousOn).toBeTruthy();
    expect(response.body.cards.falls.length).toBeGreaterThan(0);
  });

  it('returns sealed rises and falls once a second price day exists', async () => {
    const latest = await prisma.sealedPriceHistory.findFirstOrThrow({
      where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
      orderBy: { capturedOn: 'desc' },
    });
    const previousOn = new Date(latest.capturedOn);
    previousOn.setUTCDate(previousOn.getUTCDate() - 1);
    const created = await prisma.sealedPriceHistory.create({
      data: {
        sealedProductId: latest.sealedProductId,
        providerId: latest.providerId,
        currency: 'EUR',
        market: Number(latest.market) + 5,
        capturedOn: previousOn,
        priceBasis: latest.priceBasis,
      },
    });
    sealedHistoryId = created.id;

    const response = await request(app.getHttpServer()).get('/api/v1/trends');
    expect(response.status).toBe(200);
    expect(response.body.sealed.comparedOn).toBeTruthy();
    expect(response.body.sealed.previousOn).toBeTruthy();
    expect(response.body.sealed.falls.length).toBeGreaterThan(0);
  });
});
