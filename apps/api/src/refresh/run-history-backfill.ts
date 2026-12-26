import '../config/load-dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { parseEnv } from '../config/env.schema';
import { backfillLastMonthHistory } from './history-backfill';

async function main(): Promise<void> {
  const env = parseEnv(process.env);
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });
  await prisma.$connect();
  try {
    const result = await backfillLastMonthHistory(prisma);
    console.log(
      `History backfill ${result.previousOn ?? 'none'} -> ${result.comparedOn ?? 'none'}: ${result.cardPrices} card prices, ${result.sealedPrices} sealed prices`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
