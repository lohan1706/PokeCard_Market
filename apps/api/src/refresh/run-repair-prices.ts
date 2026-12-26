import '../config/load-dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { parseEnv } from '../config/env.schema';
import { repairStoredPrices } from './repair-prices';

async function main(): Promise<void> {
  const env = parseEnv(process.env);
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });
  await prisma.$connect();
  try {
    const result = await repairStoredPrices(prisma);
    console.log(
      `Price repair: ${result.cards} card prices, ${result.sealed} sealed prices, ${result.removedSealed} sealed prices removed`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
