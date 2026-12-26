import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';

describe('password reset', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    process.env.PASSWORD_RESET_SHOW_LINK = 'true';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: { endsWith: '@reset.test' } } });
    await app.close();
  });

  it('resets the password and rejects the old one', async () => {
    const email = `collector.${Date.now()}@reset.test`;
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      email,
      password: 'Valide1234',
      displayName: 'Reset Test',
    });

    const forgot = await request(app.getHttpServer())
      .post('/api/v1/auth/password/forgot')
      .send({ email });
    expect(forgot.status).toBe(200);
    expect(forgot.body.resetPath).toMatch(/^\/reset-password\?token=/);
    const token = new URL(forgot.body.resetPath, 'http://localhost').searchParams.get('token');

    const reset = await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token, password: 'Nouveau1234' });
    expect(reset.status).toBe(204);

    const oldLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Valide1234' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'Nouveau1234' });
    expect(newLogin.status).toBe(200);

    const reused = await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ token, password: 'Encore1234' });
    expect(reused.status).toBe(401);
  });
});
