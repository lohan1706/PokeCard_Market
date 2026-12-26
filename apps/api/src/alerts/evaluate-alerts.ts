import type { PrismaClient } from '../generated/prisma/client';
import { alertReached } from './alert-rule';

export async function evaluatePriceAlerts(prisma: PrismaClient): Promise<number> {
  const alerts = await prisma.priceAlert.findMany({
    where: { isActive: true, currency: 'EUR' },
    include: {
      cardVariant: {
        include: {
          variant: true,
          card: true,
          prices: {
            where: { currency: 'EUR' },
            orderBy: { capturedOn: 'desc' },
            take: 1,
          },
        },
      },
      sealedProduct: {
        include: {
          prices: {
            where: { currency: 'EUR' },
            orderBy: { capturedOn: 'desc' },
            take: 1,
          },
        },
      },
    },
  });

  let triggered = 0;
  for (const alert of alerts) {
    const price = alert.cardVariant?.prices[0] ?? alert.sealedProduct?.prices[0];
    const market = price ? Number(price.market.toFixed(2)) : null;
    const reached =
      market !== null && alertReached(alert.direction, market, Number(alert.threshold.toFixed(2)));

    if (!reached) {
      if (alert.lastTriggeredAt) {
        await prisma.priceAlert.update({
          where: { id: alert.id },
          data: { lastTriggeredAt: null },
        });
      }
      continue;
    }
    if (alert.lastTriggeredAt || market === null) {
      continue;
    }

    const name = alert.cardVariant?.card.name ?? alert.sealedProduct?.name ?? 'Produit';
    const detail = alert.cardVariant?.variant.name ?? alert.sealedProduct?.category ?? '';
    const directionLabel = alert.direction === 'BELOW' ? 'sous' : 'au-dessus de';
    const event = await prisma.alertEvent.create({
      data: {
        priceAlertId: alert.id,
        market: market.toFixed(2),
        currency: 'EUR',
      },
    });
    await prisma.notification.create({
      data: {
        userId: alert.userId,
        priceAlertId: alert.id,
        alertEventId: event.id,
        type: 'PRICE_ALERT',
        title: `${name} ${directionLabel} ${alert.threshold.toFixed(2)} €`.slice(0, 160),
        body: `${name} · ${detail} est à ${market.toFixed(2)} €.`.slice(0, 500),
      },
    });
    await prisma.priceAlert.update({
      where: { id: alert.id },
      data: { lastTriggeredAt: new Date() },
    });
    triggered += 1;
  }
  return triggered;
}
