import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('alerts', () => {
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
    await prisma.user.deleteMany({ where: { email: { endsWith: '@alerts.test' } } });
    await app.close();
  });

  it('creates an alert and notifies when the price is already under the threshold', async () => {
    const anonymous = await request(app.getHttpServer()).get('/api/v1/alerts');
    expect(anonymous.status).toBe(401);

    const email = `collector.${Date.now()}@alerts.test`;
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email,
      password: 'Valide1234',
      displayName: 'Alerte Test',
    });
    const agent = request.agent(app.getHttpServer());
    const login = await agent.post('/api/v1/auth/login').send({ email, password: 'Valide1234' });
    expect(login.status).toBe(200);

    const card = await request(app.getHttpServer())
      .get('/api/v1/cards')
      .query({ name: 'Dracaufeu', set: 'base1', language: 'fr' });
    const cardId = card.body.items[0].id as string;
    const detail = await request(app.getHttpServer()).get(`/api/v1/cards/${cardId}`);
    const variant = detail.body.variants.find((item: { market: string | null }) => item.market);
    const market = Number(variant.market);

    const created = await agent.post('/api/v1/alerts').send({
      cardId,
      variant: variant.code,
      direction: 'BELOW',
      threshold: market + 10,
    });
    expect(created.status).toBe(201);
    expect(created.body.alerts).toHaveLength(1);
    expect(created.body.notifications[0].title).toContain('Dracaufeu');

    const listed = await agent.get('/api/v1/alerts');
    expect(listed.body.notifications).toHaveLength(1);

    const sealed = await request(app.getHttpServer())
      .get('/api/v1/sealed')
      .query({ name: '30th Celebration Booster' });
    const product = sealed.body.items[0] as { id: string; name: string; market: string };
    const sealedAlert = await agent.post('/api/v1/alerts').send({
      sealedProductId: product.id,
      direction: 'BELOW',
      threshold: Number(product.market) + 10,
    });
    expect(sealedAlert.status).toBe(201);
    expect(
      sealedAlert.body.alerts.some((alert: { name: string }) => alert.name === product.name),
    ).toBe(true);
    expect(
      sealedAlert.body.notifications.some((notification: { title: string }) =>
        notification.title.includes(product.name),
      ),
    ).toBe(true);
  });
});
