import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { cardmarketProductUrl } from '../catalog/cardmarket-url';
import { PrismaService } from '../prisma/prisma.service';
import { defaultSealedLanguage } from '../sealed/sealed-language';
import {
  cardUnitPrice,
  changeAmount,
  changePercent,
  lineTotal,
  money,
  previousPoint,
  priceOn,
  type PricePoint,
} from './collection-value';
import type { AddCardDto } from './dto/add-card.dto';
import type { AddSealedDto } from './dto/add-sealed.dto';
import type { UpdateItemDto } from './dto/update-item.dto';

type HistoryRow = { capturedOn: Date; market: { toFixed(digits: number): string } };

@Injectable()
export class CollectionService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const collection = await this.ensureCollection(userId);
    const items = await this.prisma.collectionItem.findMany({
      where: { collectionId: collection.id },
      orderBy: { createdAt: 'asc' },
      include: {
        condition: true,
        cardVariant: {
          include: {
            variant: true,
            card: { include: { set: true } },
            prices: {
              where: { currency: 'EUR' },
              orderBy: { capturedOn: 'desc' },
              take: 1,
            },
            priceHistory: {
              where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
              orderBy: { capturedOn: 'asc' },
            },
          },
        },
        sealedProduct: {
          include: {
            set: true,
            prices: {
              where: { currency: 'EUR' },
              orderBy: { capturedOn: 'desc' },
              take: 1,
            },
            priceHistory: {
              where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
              orderBy: { capturedOn: 'asc' },
            },
          },
        },
      },
    });

    const presented = items.map((item) => this.presentItem(item));
    const priced = presented.filter((item) => item.lineValue !== null);
    const value = money(priced.reduce((sum, item) => sum + Number(item.lineValue), 0));
    const comparable = priced.filter((item) => item.previousLineValue !== null);
    const previousValue =
      comparable.length > 0 && comparable.length === priced.length
        ? money(comparable.reduce((sum, item) => sum + Number(item.previousLineValue), 0))
        : null;
    const valuedOn =
      presented
        .map((item) => item.capturedOn)
        .filter((day): day is string => Boolean(day))
        .sort()
        .at(-1) ?? null;

    if (valuedOn) {
      await this.prisma.collectionValuation.upsert({
        where: {
          collectionId_valuedOn: {
            collectionId: collection.id,
            valuedOn: new Date(`${valuedOn}T00:00:00.000Z`),
          },
        },
        update: { marketValue: value, costBasis: '0.00', currency: 'EUR' },
        create: {
          collectionId: collection.id,
          valuedOn: new Date(`${valuedOn}T00:00:00.000Z`),
          marketValue: value,
          costBasis: '0.00',
          currency: 'EUR',
        },
      });
    }

    return {
      value,
      previousValue,
      changeAmount: previousValue ? changeAmount(value, previousValue) : null,
      changePercent: previousValue ? changePercent(value, previousValue) : null,
      currency: 'EUR',
      valuedOn,
      items: presented,
      history: this.history(items),
    };
  }

  async addCard(userId: string, dto: AddCardDto) {
    const collection = await this.ensureCollection(userId);
    const quantity = dto.quantity ?? 1;
    const variant = await this.prisma.cardVariant.findFirst({
      where: { cardId: dto.cardId, variant: { code: dto.variant } },
      select: { id: true },
    });
    if (!variant) {
      throw new NotFoundException('Variante introuvable');
    }
    const condition = await this.prisma.condition.findUnique({
      where: { code: dto.condition.trim().toUpperCase() },
    });
    if (!condition) {
      throw new BadRequestException('État inconnu');
    }
    const existing = await this.prisma.collectionItem.findFirst({
      where: {
        collectionId: collection.id,
        cardVariantId: variant.id,
        conditionId: condition.id,
      },
    });
    if (existing) {
      await this.prisma.collectionItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(9999, existing.quantity + quantity) },
      });
    } else {
      await this.prisma.collectionItem.create({
        data: {
          collectionId: collection.id,
          cardVariantId: variant.id,
          conditionId: condition.id,
          quantity,
        },
      });
    }
    return this.get(userId);
  }

  async addSealed(userId: string, dto: AddSealedDto) {
    const collection = await this.ensureCollection(userId);
    const quantity = dto.quantity ?? 1;
    const product = await this.prisma.sealedProduct.findUnique({
      where: { id: dto.sealedProductId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Produit scellé introuvable');
    }
    const existing = await this.prisma.collectionItem.findFirst({
      where: { collectionId: collection.id, sealedProductId: product.id },
    });
    if (existing) {
      await this.prisma.collectionItem.update({
        where: { id: existing.id },
        data: { quantity: Math.min(9999, existing.quantity + quantity) },
      });
    } else {
      await this.prisma.collectionItem.create({
        data: {
          collectionId: collection.id,
          sealedProductId: product.id,
          quantity,
        },
      });
    }
    return this.get(userId);
  }

  async updateItem(userId: string, itemId: string, dto: UpdateItemDto) {
    const item = await this.ownedItem(userId, itemId);
    if (dto.quantity === undefined && dto.verifiedPrice === undefined) {
      throw new BadRequestException('Aucune modification');
    }
    const verified =
      dto.verifiedPrice === undefined
        ? {}
        : dto.verifiedPrice === null
          ? { verifiedPrice: null, verifiedOn: null }
          : {
              verifiedPrice: dto.verifiedPrice.toFixed(2),
              verifiedOn: new Date(),
            };
    await this.prisma.collectionItem.update({
      where: { id: item.id },
      data: {
        ...(dto.quantity === undefined ? {} : { quantity: dto.quantity }),
        ...verified,
      },
    });
    return this.get(userId);
  }

  async remove(userId: string, itemId: string) {
    const item = await this.ownedItem(userId, itemId);
    await this.prisma.collectionItem.delete({ where: { id: item.id } });
    return this.get(userId);
  }

  private async ensureCollection(userId: string) {
    const existing = await this.prisma.collection.findUnique({ where: { userId } });
    if (existing) {
      return existing;
    }
    return this.prisma.collection.create({
      data: { userId, name: 'Ma collection' },
    });
  }

  private async ownedItem(userId: string, itemId: string) {
    const item = await this.prisma.collectionItem.findFirst({
      where: { id: itemId, collection: { userId } },
    });
    if (!item) {
      throw new NotFoundException('Élément de collection introuvable');
    }
    return item;
  }

  private presentItem(item: {
    id: string;
    quantity: number;
    verifiedPrice: { toFixed(digits: number): string } | null;
    verifiedOn: Date | null;
    condition: {
      code: string;
      label: string;
      coefficient: { toFixed(digits: number): string };
    } | null;
    cardVariant: {
      cardmarketProductId: number | null;
      variant: { code: string; name: string };
      card: {
        id: string;
        name: string;
        imageUrl: string | null;
        set: { name: string; language: string };
      };
      prices: Array<{ market: { toFixed(digits: number): string }; capturedOn: Date }>;
      priceHistory: HistoryRow[];
    } | null;
    sealedProduct: {
      id: string;
      name: string;
      category: string;
      cardmarketProductId: number;
      set: { name: string; language: string } | null;
      prices: Array<{ market: { toFixed(digits: number): string }; capturedOn: Date }>;
      priceHistory: HistoryRow[];
    } | null;
  }) {
    if (item.cardVariant) {
      const reference = item.cardVariant.prices[0]?.market.toFixed(2) ?? null;
      const capturedOn = item.cardVariant.prices[0]?.capturedOn.toISOString().slice(0, 10) ?? null;
      const coefficient = item.condition?.coefficient.toFixed(4) ?? null;
      const referenceUnit = cardUnitPrice(reference, coefficient);
      const verifiedPrice = item.verifiedPrice?.toFixed(2) ?? null;
      const unitPrice = verifiedPrice ?? referenceUnit;
      const history = this.points(item.cardVariant.priceHistory, coefficient);
      const previous = previousPoint(history, capturedOn);
      const previousUnit = verifiedPrice ? null : previous ? previous.amount : null;
      return {
        id: item.id,
        kind: 'card' as const,
        name: item.cardVariant.card.name,
        detail: `${item.cardVariant.card.set.name} · ${item.cardVariant.variant.name} · ${item.condition?.code ?? ''}`,
        language: item.cardVariant.card.set.language,
        condition: item.condition?.code ?? null,
        setName: item.cardVariant.card.set.name,
        href: `/cards/${item.cardVariant.card.id}`,
        sourceUrl: cardmarketProductUrl(item.cardVariant.cardmarketProductId, {
          language: item.cardVariant.card.set.language,
          condition: item.condition?.code,
        }),
        imageUrl: item.cardVariant.card.imageUrl,
        quantity: item.quantity,
        referencePrice: reference,
        unitPrice,
        verifiedPrice,
        verifiedOn: item.verifiedOn?.toISOString().slice(0, 10) ?? null,
        priceKind: verifiedPrice ? ('verified' as const) : ('reference' as const),
        previousUnitPrice: previousUnit,
        lineValue: lineTotal(unitPrice, item.quantity),
        previousLineValue: lineTotal(previousUnit, item.quantity),
        changePercent: unitPrice && previousUnit ? changePercent(unitPrice, previousUnit) : null,
        capturedOn,
        currency: 'EUR',
      };
    }

    const product = item.sealedProduct;
    const referenceUnit = product?.prices[0]?.market.toFixed(2) ?? null;
    const capturedOn = product?.prices[0]?.capturedOn.toISOString().slice(0, 10) ?? null;
    const verifiedPrice = item.verifiedPrice?.toFixed(2) ?? null;
    const unitPrice = verifiedPrice ?? referenceUnit;
    const history = product ? this.points(product.priceHistory, null) : [];
    const previous = previousPoint(history, capturedOn);
    const previousUnit = verifiedPrice ? null : previous ? previous.amount : null;
    return {
      id: item.id,
      kind: 'sealed' as const,
      name: product?.name ?? 'Produit scellé',
      detail: product?.set
        ? `${product.category} · ${product.set.name}`
        : (product?.category ?? ''),
      language: product ? defaultSealedLanguage(product.name, product.set?.language) : null,
      condition: null,
      setName: product?.set?.name ?? null,
      href: product ? `/sealed/${product.id}` : '/sealed',
      sourceUrl: cardmarketProductUrl(product?.cardmarketProductId, {
        language: product ? defaultSealedLanguage(product.name, product.set?.language) : null,
      }),
      imageUrl: product ? `/api/v1/sealed/${product.id}/image` : null,
      quantity: item.quantity,
      referencePrice: referenceUnit,
      unitPrice,
      verifiedPrice,
      verifiedOn: item.verifiedOn?.toISOString().slice(0, 10) ?? null,
      priceKind: verifiedPrice ? ('verified' as const) : ('reference' as const),
      previousUnitPrice: previousUnit,
      lineValue: lineTotal(unitPrice, item.quantity),
      previousLineValue: lineTotal(previousUnit, item.quantity),
      changePercent: unitPrice && previousUnit ? changePercent(unitPrice, previousUnit) : null,
      capturedOn,
      currency: 'EUR',
    };
  }

  private points(rows: HistoryRow[], coefficient: string | null): PricePoint[] {
    return rows.map((row) => {
      const reference = row.market.toFixed(2);
      return {
        date: row.capturedOn.toISOString().slice(0, 10),
        amount: coefficient ? (cardUnitPrice(reference, coefficient) ?? reference) : reference,
      };
    });
  }

  private history(
    items: Array<{
      quantity: number;
      condition: { coefficient: { toFixed(digits: number): string } } | null;
      cardVariant: { priceHistory: HistoryRow[] } | null;
      sealedProduct: { priceHistory: HistoryRow[] } | null;
    }>,
  ) {
    const series = items.map((item) => ({
      quantity: item.quantity,
      points: item.cardVariant
        ? this.points(item.cardVariant.priceHistory, item.condition?.coefficient.toFixed(4) ?? null)
        : this.points(item.sealedProduct?.priceHistory ?? [], null),
    }));
    const dates = [
      ...new Set(series.flatMap((item) => item.points.map((point) => point.date))),
    ].sort();
    return dates.flatMap((date) => {
      let total = 0;
      let complete = series.length > 0;
      for (const item of series) {
        const unit = priceOn(item.points, date);
        if (!unit) {
          complete = false;
          break;
        }
        total += Number(unit) * item.quantity;
      }
      return complete ? [{ date, amount: money(total) }] : [];
    });
  }
}
