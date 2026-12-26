import type { PrismaClient } from '../generated/prisma/client';
import { guideDay, referencePrice, sealedReferencePrice, type GuidePrice } from './reference-price';

const PRICE_GUIDE_URL =
  'https://downloads.s3.cardmarket.com/productCatalog/priceGuide/price_guide_6.json';

type PriceGuideFile = {
  createdAt: string;
  priceGuides: Array<{
    idProduct: number;
    trend?: number | null;
    avg?: number | null;
    low?: number | null;
  }>;
};

export type PriceRefreshResult = {
  capturedOn: string;
  cardPrices: number;
  sealedPrices: number;
};

async function downloadGuide(): Promise<PriceGuideFile> {
  const response = await fetch(PRICE_GUIDE_URL);
  if (!response.ok) {
    throw new Error(`Guide Cardmarket indisponible (${response.status})`);
  }
  return (await response.json()) as PriceGuideFile;
}

async function writeCardPrice(
  prisma: PrismaClient,
  input: {
    cardVariantId: string;
    providerId: string;
    productId: number;
    price: GuidePrice;
    capturedOn: Date;
  },
): Promise<void> {
  const data = {
    market: input.price.market,
    low: input.price.low,
    mid: input.price.mid,
    priceBasis: input.price.basis,
    capturedOn: input.capturedOn,
    externalId: String(input.productId),
    sourceUrl: `https://www.cardmarket.com/fr/Pokemon/Products?idProduct=${input.productId}`,
  };
  await prisma.price.upsert({
    where: {
      cardVariantId_providerId_currency_conditionCode: {
        cardVariantId: input.cardVariantId,
        providerId: input.providerId,
        currency: 'EUR',
        conditionCode: 'UNSPECIFIED',
      },
    },
    create: {
      cardVariantId: input.cardVariantId,
      providerId: input.providerId,
      currency: 'EUR',
      conditionCode: 'UNSPECIFIED',
      ...data,
    },
    update: data,
  });

  const existing = await prisma.priceHistory.findUnique({
    where: {
      cardVariantId_providerId_currency_conditionCode_capturedOn: {
        cardVariantId: input.cardVariantId,
        providerId: input.providerId,
        currency: 'EUR',
        conditionCode: 'UNSPECIFIED',
        capturedOn: input.capturedOn,
      },
    },
  });
  if (!existing) {
    await prisma.priceHistory.create({
      data: {
        cardVariantId: input.cardVariantId,
        providerId: input.providerId,
        currency: 'EUR',
        conditionCode: 'UNSPECIFIED',
        ...data,
      },
    });
    return;
  }
  if (existing.market.toFixed(2) !== input.price.market) {
    await prisma.priceHistory.update({
      where: { id: existing.id },
      data: { ...data, isCorrected: true },
    });
  }
}

async function writeSealedPrice(
  prisma: PrismaClient,
  input: {
    sealedProductId: string;
    providerId: string;
    price: GuidePrice;
    capturedOn: Date;
  },
): Promise<void> {
  const data = {
    market: input.price.market,
    low: input.price.low,
    mid: input.price.mid,
    priceBasis: input.price.basis,
    capturedOn: input.capturedOn,
  };
  await prisma.sealedPrice.upsert({
    where: {
      sealedProductId_providerId_currency: {
        sealedProductId: input.sealedProductId,
        providerId: input.providerId,
        currency: 'EUR',
      },
    },
    create: {
      sealedProductId: input.sealedProductId,
      providerId: input.providerId,
      currency: 'EUR',
      ...data,
    },
    update: data,
  });
  await prisma.sealedPriceHistory.upsert({
    where: {
      sealedProductId_providerId_currency_capturedOn: {
        sealedProductId: input.sealedProductId,
        providerId: input.providerId,
        currency: 'EUR',
        capturedOn: input.capturedOn,
      },
    },
    create: {
      sealedProductId: input.sealedProductId,
      providerId: input.providerId,
      currency: 'EUR',
      ...data,
    },
    update: data,
  });
}

export async function refreshCardmarketPrices(
  prisma: PrismaClient,
  guide?: PriceGuideFile,
): Promise<PriceRefreshResult> {
  const file = guide ?? (await downloadGuide());
  const capturedOn = guideDay(file.createdAt);
  const prices = new Map(
    file.priceGuides.flatMap((row) => {
      const price = referencePrice(row);
      return price ? [[row.idProduct, price] as const] : [];
    }),
  );
  const sealedPricesByProduct = new Map(
    file.priceGuides.flatMap((row) => {
      const price = sealedReferencePrice(row);
      return price ? [[row.idProduct, price] as const] : [];
    }),
  );
  const provider = await prisma.priceProvider.findUniqueOrThrow({ where: { code: 'CARDMARKET' } });

  const variants = await prisma.cardVariant.findMany({
    where: { cardmarketProductId: { not: null } },
    select: { id: true, cardmarketProductId: true },
  });
  let cardPrices = 0;
  for (const variant of variants) {
    const productId = variant.cardmarketProductId;
    if (!productId) {
      continue;
    }
    const price = prices.get(productId);
    if (!price) {
      continue;
    }
    await writeCardPrice(prisma, {
      cardVariantId: variant.id,
      providerId: provider.id,
      productId,
      price,
      capturedOn,
    });
    cardPrices += 1;
  }

  const sealed = await prisma.sealedProduct.findMany({
    select: { id: true, cardmarketProductId: true },
  });
  let sealedPrices = 0;
  for (const product of sealed) {
    const price = sealedPricesByProduct.get(product.cardmarketProductId);
    if (!price) {
      const listed = file.priceGuides.some((row) => row.idProduct === product.cardmarketProductId);
      if (listed) {
        await prisma.sealedPrice.deleteMany({
          where: { sealedProductId: product.id, currency: 'EUR' },
        });
      }
      continue;
    }
    await writeSealedPrice(prisma, {
      sealedProductId: product.id,
      providerId: provider.id,
      price,
      capturedOn,
    });
    sealedPrices += 1;
  }

  return {
    capturedOn: capturedOn.toISOString().slice(0, 10),
    cardPrices,
    sealedPrices,
  };
}
