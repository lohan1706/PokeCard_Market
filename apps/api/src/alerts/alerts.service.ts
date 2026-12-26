import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { evaluatePriceAlerts } from './evaluate-alerts';
import type { CreateAlertDto } from './dto/create-alert.dto';

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string) {
    await evaluatePriceAlerts(this.prisma);
    const [alerts, notifications] = await Promise.all([
      this.prisma.priceAlert.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: {
          cardVariant: {
            include: {
              variant: true,
              card: { include: { set: true } },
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
      }),
      this.prisma.notification.findMany({
        where: { userId, type: 'PRICE_ALERT' },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    return {
      alerts: alerts.map((alert) => ({
        id: alert.id,
        direction: alert.direction,
        threshold: alert.threshold.toFixed(2),
        currency: alert.currency.trim(),
        isActive: alert.isActive,
        lastTriggeredAt: alert.lastTriggeredAt?.toISOString() ?? null,
        href: alert.cardVariant
          ? `/cards/${alert.cardVariant.card.id}`
          : `/sealed/${alert.sealedProduct?.id ?? ''}`,
        name: alert.cardVariant?.card.name ?? alert.sealedProduct?.name ?? 'Produit',
        detail: alert.cardVariant
          ? `${alert.cardVariant.card.set.name} · ${alert.cardVariant.variant.name}`
          : (alert.sealedProduct?.category ?? ''),
        market:
          alert.cardVariant?.prices[0]?.market.toFixed(2) ??
          alert.sealedProduct?.prices[0]?.market.toFixed(2) ??
          null,
      })),
      notifications: notifications.map((notification) => ({
        id: notification.id,
        title: notification.title,
        body: notification.body,
        readAt: notification.readAt?.toISOString() ?? null,
        createdAt: notification.createdAt.toISOString(),
      })),
    };
  }

  async create(userId: string, input: CreateAlertDto) {
    const target = await this.resolveTarget(input);
    try {
      await this.prisma.priceAlert.create({
        data: {
          userId,
          cardVariantId: target.cardVariantId,
          sealedProductId: target.sealedProductId,
          direction: input.direction,
          threshold: input.threshold.toFixed(2),
          currency: 'EUR',
          isActive: true,
        },
      });
    } catch {
      throw new BadRequestException('Cette alerte existe déjà');
    }
    return this.list(userId);
  }

  private async resolveTarget(input: CreateAlertDto) {
    if (input.sealedProductId) {
      const product = await this.prisma.sealedProduct.findUnique({
        where: { id: input.sealedProductId },
        select: { id: true },
      });
      if (!product) {
        throw new NotFoundException('Produit scellé introuvable');
      }
      return { cardVariantId: null, sealedProductId: product.id };
    }
    if (!input.cardId || !input.variant) {
      throw new BadRequestException('Carte ou produit scellé requis');
    }
    const variant = await this.prisma.cardVariant.findFirst({
      where: { cardId: input.cardId, variant: { code: input.variant } },
      select: { id: true },
    });
    if (!variant) {
      throw new NotFoundException('Variante introuvable');
    }
    return { cardVariantId: variant.id, sealedProductId: null };
  }

  async update(userId: string, id: string, isActive: boolean) {
    const alert = await this.prisma.priceAlert.findFirst({ where: { id, userId } });
    if (!alert) {
      throw new NotFoundException('Alerte introuvable');
    }
    await this.prisma.priceAlert.update({
      where: { id },
      data: { isActive, lastTriggeredAt: isActive ? alert.lastTriggeredAt : null },
    });
    return this.list(userId);
  }

  async remove(userId: string, id: string) {
    const alert = await this.prisma.priceAlert.findFirst({ where: { id, userId } });
    if (!alert) {
      throw new NotFoundException('Alerte introuvable');
    }
    await this.prisma.priceAlert.delete({ where: { id } });
    return this.list(userId);
  }

  async markRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!notification) {
      throw new NotFoundException('Notification introuvable');
    }
    await this.prisma.notification.update({
      where: { id },
      data: { readAt: notification.readAt ?? new Date() },
    });
    return this.list(userId);
  }
}
