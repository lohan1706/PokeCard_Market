import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { demoRoles, demoUsers, demoVariants } from './demo-catalog';
import { hashPassword } from './password';
import { CARDMARKET_CONDITIONS } from '../src/catalog/condition-price';
import { seedRealCatalog, type RealCatalogCounts } from './real-catalog-seed';

export type SeedCounts = RealCatalogCounts & {
  users: number;
  variants: number;
};

function createPrisma(): PrismaClient {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
}

export async function seedDemo(prisma: PrismaClient): Promise<SeedCounts> {
  for (const role of demoRoles) {
    await prisma.role.upsert({
      where: { code: role.code },
      create: role,
      update: { label: role.label },
    });
  }

  for (const user of demoUsers) {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: user.roleCode } });
    await prisma.user.upsert({
      where: { email: user.email },
      create: {
        email: user.email,
        displayName: user.displayName,
        passwordHash: hashPassword(user.password, user.salt),
        roleId: role.id,
      },
      update: {
        displayName: user.displayName,
        roleId: role.id,
      },
    });
  }

  for (const variant of demoVariants) {
    await prisma.variant.upsert({
      where: { code: variant.code },
      create: variant,
      update: {
        name: variant.name,
        sortOrder: variant.sortOrder,
        fallbackCoefficient: variant.fallbackCoefficient,
      },
    });
  }

  for (const condition of CARDMARKET_CONDITIONS) {
    await prisma.condition.upsert({
      where: { code: condition.code },
      create: {
        code: condition.code,
        label: condition.label,
        coefficient: condition.coefficient,
      },
      update: {
        label: condition.label,
        coefficient: condition.coefficient,
      },
    });
  }

  const catalog = await seedRealCatalog(prisma);
  return {
    users: demoUsers.length,
    variants: demoVariants.length,
    ...catalog,
  };
}

export async function runSeed(): Promise<SeedCounts> {
  const prisma = createPrisma();
  try {
    return await seedDemo(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

const invokedDirectly =
  process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');

if (invokedDirectly) {
  runSeed()
    .then((counts) => {
      console.log(
        `Seed : ${counts.users} utilisateurs, ${counts.sets} extensions, ${counts.cards} cartes, ${counts.pricedVariants} prix de cartes, ${counts.sealed} produits scellés.`,
      );
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exitCode = 1;
    });
}
