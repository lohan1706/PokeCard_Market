import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { presentCard, type CatalogCard } from './catalog.presenter';
import type { ConditionQuote } from './condition-price';
import type { CatalogQuery } from './catalog.query';
import { catalogCardSelect } from './catalog.select';
import { catalogFilterSql, catalogOrderSql } from './catalog.sql';
import { fetchCardImage } from './card-image';
import { groupSets, resolveSetCodes, withClassicCollection } from './set-group';

export type CatalogPage = {
  items: CatalogCard[];
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
};

export type CatalogFilters = {
  sets: Array<{
    code: string;
    name: string;
    languages: string[];
    names: string[];
    labels: Record<string, string>;
  }>;
  rarities: string[];
  languages: string[];
  variants: Array<{ code: string; name: string }>;
  conditions: ConditionQuote[];
};

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: CatalogQuery): Promise<CatalogPage> {
    const setCodes = query.set ? await this.matchingSetCodes(query.set) : undefined;
    const where = catalogFilterSql(query, setCodes);
    const orderBy = catalogOrderSql(query);
    const skip = (query.page - 1) * query.pageSize;
    const [countRows, idRows] = await Promise.all([
      this.prisma.$queryRaw<Array<{ total: number }>>`
        SELECT COUNT(*)::int AS total
        FROM "Card" c
        JOIN "Set" s ON s.id = c."setId"
        WHERE ${where}
      `,
      this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT c.id
        FROM "Card" c
        JOIN "Set" s ON s.id = c."setId"
        WHERE ${where}
        ORDER BY ${orderBy}
        LIMIT ${query.pageSize} OFFSET ${skip}
      `,
    ]);
    const total = countRows[0]?.total ?? 0;
    const ids = idRows.map((row) => row.id);
    if (ids.length === 0) {
      return this.page([], total, query);
    }

    const cards = await this.prisma.card.findMany({
      where: { id: { in: ids } },
      select: catalogCardSelect,
    });
    const byId = new Map(cards.map((card) => [card.id, card]));
    const ordered = ids.flatMap((id) => {
      const card = byId.get(id);
      return card ? [card] : [];
    });
    return this.page(ordered, total, query, await this.conditionQuotes());
  }

  async detail(id: string): Promise<CatalogCard> {
    const card = await this.prisma.card.findUnique({
      where: { id },
      select: catalogCardSelect,
    });
    if (!card) {
      throw new NotFoundException('Carte introuvable');
    }
    const presented = presentCard(card, await this.conditionQuotes());
    return {
      ...presented,
      languages: await this.cardLanguages(card.id, card.set.code, card.number),
    };
  }

  private async cardLanguages(cardId: string, setCode: string, number: string) {
    const sets = await this.prisma.set.findMany({
      select: { code: true, name: true, language: true },
    });
    const codes = resolveSetCodes(sets, setCode);
    const siblings = await this.prisma.card.findMany({
      where: { number, set: { code: { in: codes.length > 0 ? codes : [setCode] } } },
      select: {
        id: true,
        set: { select: { language: true } },
        variants: {
          select: {
            prices: {
              where: { currency: 'EUR' },
              orderBy: { capturedOn: 'desc' },
              take: 1,
              select: { market: true, currency: true },
            },
          },
        },
      },
    });
    const order = ['fr', 'en', 'it', 'ja', 'zh'];
    const languages = siblings
      .map((sibling) => ({
        language: sibling.set.language,
        id: sibling.id,
        market: lowestMarket(sibling.variants),
      }))
      .sort((left, right) => order.indexOf(left.language) - order.indexOf(right.language));
    return languages.length > 0 ? languages : [{ language: '', id: cardId, market: null }];
  }

  async history(id: string, variantCode?: string) {
    const card = await this.prisma.card.findUnique({
      where: { id },
      select: {
        id: true,
        variants: {
          select: {
            variant: { select: { code: true, name: true } },
            priceHistory: {
              where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
              orderBy: { capturedOn: 'asc' },
              select: { capturedOn: true, market: true, priceBasis: true },
            },
          },
        },
      },
    });
    if (!card) {
      throw new NotFoundException('Carte introuvable');
    }
    const variants = card.variants
      .filter((variant) => !variantCode || variant.variant.code === variantCode)
      .map((variant) => ({
        code: variant.variant.code,
        name: variant.variant.name,
        points: variant.priceHistory.map((point) => ({
          date: point.capturedOn.toISOString().slice(0, 10),
          amount: point.market.toFixed(2),
          basis: point.priceBasis,
        })),
      }));
    return { cardId: card.id, currency: 'EUR', variants };
  }

  async filters(): Promise<CatalogFilters> {
    const [sets, rarities, languages, variants, conditions] = await Promise.all([
      this.prisma.set.findMany({
        select: { code: true, name: true, language: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.card.findMany({
        where: { rarity: { not: null } },
        distinct: ['rarity'],
        select: { rarity: true },
        orderBy: { rarity: 'asc' },
      }),
      this.prisma.set.findMany({
        distinct: ['language'],
        select: { language: true },
        orderBy: { language: 'asc' },
      }),
      this.prisma.variant.findMany({
        select: { code: true, name: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.conditionQuotes(),
    ]);

    return {
      sets: groupSets(sets).map((set) => ({
        code: set.code,
        name: set.name,
        languages: set.languages,
        names: set.names,
        labels: set.labels,
      })),
      rarities: rarities.flatMap((row) => (row.rarity ? [row.rarity] : [])),
      languages: languages.map((row) => row.language),
      variants,
      conditions,
    };
  }

  private async matchingSetCodes(requested: string): Promise<string[]> {
    const sets = await this.prisma.set.findMany({
      select: { code: true, name: true, language: true },
    });
    return withClassicCollection(sets, resolveSetCodes(sets, requested));
  }

  async image(id: string) {
    const card = await this.prisma.card.findUnique({
      where: { id },
      select: {
        number: true,
        imageUrl: true,
        set: { select: { code: true } },
        variants: { select: { cardmarketProductId: true } },
      },
    });
    if (!card) {
      throw new NotFoundException('Carte introuvable');
    }
    const image = await fetchCardImage({
      imageUrl: card.imageUrl,
      setCode: card.set.code,
      number: card.number,
      cardmarketProductIds: card.variants.flatMap((variant) =>
        variant.cardmarketProductId ? [variant.cardmarketProductId] : [],
      ),
    });
    if (!image) {
      throw new NotFoundException('Image de la carte indisponible');
    }
    return image;
  }

  private async conditionQuotes(): Promise<ConditionQuote[]> {
    const rows = await this.prisma.condition.findMany({
      orderBy: { code: 'asc' },
    });
    const order = ['MT', 'NM', 'EX', 'GD', 'LP', 'PL', 'PO'];
    return rows
      .map((row) => ({
        code: row.code,
        label: row.label,
        coefficient: row.coefficient.toFixed(4),
      }))
      .sort((left, right) => order.indexOf(left.code) - order.indexOf(right.code));
  }

  private page(
    cards: Prisma.CardGetPayload<{ select: typeof catalogCardSelect }>[],
    total: number,
    query: CatalogQuery,
    conditions: ConditionQuote[] = [],
  ): CatalogPage {
    return {
      items: cards.map((card) => presentCard(card, conditions, query.condition)),
      page: query.page,
      pageSize: query.pageSize,
      total,
      pageCount: total === 0 ? 0 : Math.ceil(total / query.pageSize),
    };
  }
}

function lowestMarket(
  variants: Array<{
    prices: Array<{ market: { toFixed(digits: number): string }; currency: string }>;
  }>,
): { amount: string; currency: string } | null {
  const amounts = variants.flatMap((variant) =>
    variant.prices
      .filter((price) => price.currency.trim() === 'EUR')
      .map((price) => Number(price.market.toFixed(2))),
  );
  const positive = amounts.filter((amount) => Number.isFinite(amount) && amount > 0);
  if (positive.length === 0) {
    return null;
  }
  return { amount: Math.min(...positive).toFixed(2), currency: 'EUR' };
}
