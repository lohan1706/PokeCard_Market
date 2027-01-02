import 'reflect-metadata';
import './config/load-dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { parseEnv } from './config/env.schema';
import { evaluatePriceAlerts } from './alerts/evaluate-alerts';
import { refreshCatalog } from './refresh/catalog-refresh';
import { backfillLastMonthHistory } from './refresh/history-backfill';
import { refreshCardmarketPrices } from './refresh/price-refresh';
import { repairStoredPrices } from './refresh/repair-prices';
import { CATALOG_REFRESH_MS, PRICE_REFRESH_MS, refreshDue } from './refresh/reference-price';

const CHECK_EVERY_MS = 60 * 60 * 1000;

async function lastSuccess(
  prisma: PrismaClient,
  providerId: string,
  jobType: 'SETS' | 'PRICES',
): Promise<Date | null> {
  const run = await prisma.ingestionRun.findFirst({
    where: { providerId, jobType, status: 'SUCCEEDED' },
    orderBy: { finishedAt: 'desc' },
  });
  return run?.finishedAt ?? null;
}

async function recordRun(
  prisma: PrismaClient,
  providerId: string,
  jobType: 'SETS' | 'PRICES',
  work: () => Promise<{ pricesWritten: number; setsSeen: number; cardsSeen: number }>,
): Promise<void> {
  const run = await prisma.ingestionRun.create({
    data: { providerId, jobType, status: 'RUNNING' },
  });
  try {
    const result = await work();
    await prisma.ingestionRun.update({
      where: { id: run.id },
      data: {
        status: 'SUCCEEDED',
        finishedAt: new Date(),
        pricesWritten: result.pricesWritten,
        setsSeen: result.setsSeen,
        cardsSeen: result.cardsSeen,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'refresh failed';
    await prisma.ingestionRun.update({
      where: { id: run.id },
      data: { status: 'FAILED', finishedAt: new Date(), error: message.slice(0, 500) },
    });
    throw error;
  }
}

async function tick(prisma: PrismaClient): Promise<void> {
  const provider = await prisma.priceProvider.findUnique({ where: { code: 'CARDMARKET' } });
  if (!provider) {
    console.log('Cardmarket provider missing. Seed the catalog before the worker can refresh.');
    return;
  }

  const now = new Date();
  const lastCatalog = await lastSuccess(prisma, provider.id, 'SETS');
  const lastPrices = await lastSuccess(prisma, provider.id, 'PRICES');
  const catalogDue = refreshDue(lastCatalog, now, CATALOG_REFRESH_MS);
  const pricesDue = refreshDue(lastPrices, now, PRICE_REFRESH_MS);
  console.log(
    `Refresh check: catalog ${catalogDue ? 'due' : 'current'} (last ${lastCatalog?.toISOString() ?? 'never'}), prices ${pricesDue ? 'due' : 'current'} (last ${lastPrices?.toISOString() ?? 'never'})`,
  );

  if (catalogDue) {
    console.log('Weekly catalog refresh started');
    try {
      await recordRun(prisma, provider.id, 'SETS', async () => {
        const result = await refreshCatalog(prisma);
        console.log(
          `Catalog refresh: ${result.sets} sets, ${result.cardsAdded} cards added, ${result.sealedAdded} sealed products added`,
        );
        return { pricesWritten: 0, setsSeen: result.sets, cardsSeen: result.cardsAdded };
      });
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
    }
  }

  if (pricesDue) {
    console.log('Daily Cardmarket price refresh started');
    await recordRun(prisma, provider.id, 'PRICES', async () => {
      const result = await refreshCardmarketPrices(prisma);
      console.log(
        `Price refresh ${result.capturedOn}: ${result.cardPrices} card prices, ${result.sealedPrices} sealed prices`,
      );
      const triggered = await evaluatePriceAlerts(prisma);
      console.log(`Price alerts triggered: ${triggered}`);
      return {
        pricesWritten: result.cardPrices + result.sealedPrices,
        setsSeen: 0,
        cardsSeen: 0,
      };
    });
  }

  try {
    const backfill = await backfillLastMonthHistory(prisma);
    if (!backfill.skipped) {
      console.log(
        `History backfill ${backfill.previousOn} -> ${backfill.comparedOn}: ${backfill.cardPrices} card prices, ${backfill.sealedPrices} sealed prices`,
      );
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
  }
}

async function bootstrap(): Promise<void> {
  const env = parseEnv(process.env);
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });
  await prisma.$connect();

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`Worker received ${signal}, disconnecting`);
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  console.log('Catalog worker started. Prices refresh daily, catalog weekly.');
  let repairedOnce = false;
  for (;;) {
    try {
      await tick(prisma);
    } catch (error) {
      console.error(error instanceof Error ? error.message : error);
    }
    if (!repairedOnce) {
      repairedOnce = true;
      try {
        const repaired = await repairStoredPrices(prisma);
        console.log(
          `Price repair: ${repaired.cards} card prices, ${repaired.sealed} sealed prices, ${repaired.removedSealed} sealed prices removed`,
        );
      } catch (error) {
        console.error(error instanceof Error ? error.message : error);
      }
    }
    await new Promise((resolve) => setTimeout(resolve, CHECK_EVERY_MS));
  }
}

void bootstrap();
