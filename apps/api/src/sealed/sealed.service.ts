import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { groupSets, resolveSetCodes } from '../catalog/set-group';
import { setLogoFromCardImage } from './sealed-image';

export type SealedQuery = {
  name?: string;
  set?: string;
  category?: string;
  language?: string;
  page: number;
  pageSize: number;
};

@Injectable()
export class SealedService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: SealedQuery) {
    const setCodes = query.set ? await this.matchingSetCodes(query.set) : undefined;
    const where: Prisma.SealedProductWhereInput = {
      ...(query.name ? { name: { contains: query.name, mode: 'insensitive' } } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(setCodes || query.language
        ? {
            set: {
              ...(setCodes ? { code: { in: setCodes } } : {}),
              ...(query.language ? { language: query.language } : {}),
            },
          }
        : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.sealedProduct.count({ where }),
      this.prisma.sealedProduct.findMany({
        where,
        orderBy: [{ name: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          set: {
            select: {
              id: true,
              code: true,
              name: true,
              language: true,
              cards: {
                where: { imageUrl: { not: null } },
                select: { imageUrl: true },
                take: 1,
              },
            },
          },
          prices: {
            where: { currency: 'EUR' },
            orderBy: { capturedOn: 'desc' },
            take: 1,
          },
        },
      }),
    ]);

    return {
      items: items.map((item) => {
        const price = item.prices[0];
        const cardImage = item.set?.cards[0]?.imageUrl ?? null;
        return {
          id: item.id,
          name: item.name,
          category: item.category,
          cardmarketProductId: item.cardmarketProductId,
          imageUrl: setLogoFromCardImage(cardImage),
          fallbackImageUrl: cardImage,
          set: item.set
            ? { code: item.set.code, name: item.set.name, language: item.set.language }
            : null,
          market: price ? price.market.toFixed(2) : null,
          low: price?.low ? price.low.toFixed(2) : null,
          currency: price ? 'EUR' : null,
          priceBasis: price?.priceBasis ?? null,
          capturedOn: price ? price.capturedOn.toISOString().slice(0, 10) : null,
          source: price ? 'Cardmarket' : null,
        };
      }),
      page: query.page,
      pageSize: query.pageSize,
      total,
      pageCount: total === 0 ? 0 : Math.ceil(total / query.pageSize),
    };
  }

  async detail(id: string) {
    const item = await this.prisma.sealedProduct.findUnique({
      where: { id },
      include: {
        set: {
          select: {
            code: true,
            name: true,
            language: true,
            cards: {
              where: { imageUrl: { not: null } },
              select: { imageUrl: true },
              take: 1,
            },
          },
        },
        prices: {
          where: { currency: 'EUR' },
          orderBy: { capturedOn: 'desc' },
          take: 1,
        },
      },
    });
    if (!item) {
      throw new NotFoundException('Produit scellé introuvable');
    }
    const price = item.prices[0];
    const cardImage = item.set?.cards[0]?.imageUrl ?? null;
    return {
      id: item.id,
      name: item.name,
      category: item.category,
      cardmarketProductId: item.cardmarketProductId,
      imageUrl: setLogoFromCardImage(cardImage),
      fallbackImageUrl: cardImage,
      set: item.set
        ? { code: item.set.code, name: item.set.name, language: item.set.language }
        : null,
      market: price ? price.market.toFixed(2) : null,
      currency: price ? 'EUR' : null,
      capturedOn: price ? price.capturedOn.toISOString().slice(0, 10) : null,
    };
  }

  async history(id: string) {
    const item = await this.prisma.sealedProduct.findUnique({
      where: { id },
      select: {
        id: true,
        priceHistory: {
          where: { currency: 'EUR', provider: { code: 'CARDMARKET' } },
          orderBy: { capturedOn: 'asc' },
          select: { capturedOn: true, market: true, priceBasis: true },
        },
      },
    });
    if (!item) {
      throw new NotFoundException('Produit scellé introuvable');
    }
    return {
      sealedId: item.id,
      currency: 'EUR',
      points: item.priceHistory.map((point) => ({
        date: point.capturedOn.toISOString().slice(0, 10),
        amount: point.market.toFixed(2),
        basis: point.priceBasis,
      })),
    };
  }

  async filters() {
    const [categories, sets, languages, links] = await Promise.all([
      this.prisma.sealedProduct.findMany({
        distinct: ['category'],
        select: { category: true },
        orderBy: { category: 'asc' },
      }),
      this.prisma.set.findMany({
        where: { sealedProducts: { some: {} } },
        select: { code: true, name: true, language: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.set.findMany({
        where: { sealedProducts: { some: {} } },
        distinct: ['language'],
        select: { language: true },
        orderBy: { language: 'asc' },
      }),
      this.prisma.sealedProduct.findMany({
        where: { setId: { not: null } },
        select: {
          category: true,
          set: { select: { code: true, language: true } },
        },
      }),
    ]);
    const grouped = groupSets(sets);
    const groupBySetCode = new Map<string, string>();
    for (const group of grouped) {
      for (const code of group.codes) {
        groupBySetCode.set(code, group.code);
      }
    }
    const categoriesByCode = new Map<string, Record<string, Set<string>>>();
    for (const link of links) {
      if (!link.set) {
        continue;
      }
      const groupCode = groupBySetCode.get(link.set.code);
      if (!groupCode) {
        continue;
      }
      const byLanguage = categoriesByCode.get(groupCode) ?? {};
      const current = byLanguage[link.set.language] ?? new Set<string>();
      current.add(link.category);
      byLanguage[link.set.language] = current;
      categoriesByCode.set(groupCode, byLanguage);
    }
    return {
      categories: categories.map((row) => row.category),
      sets: grouped.map((set) => ({
        code: set.code,
        name: set.name,
        languages: set.languages,
        names: set.names,
        labels: set.labels,
        categoriesByLanguage: Object.fromEntries(
          Object.entries(categoriesByCode.get(set.code) ?? {}).map(([language, values]) => [
            language,
            [...values].sort(),
          ]),
        ),
      })),
      languages: languages.map((row) => row.language),
    };
  }

  private async matchingSetCodes(requested: string): Promise<string[]> {
    const sets = await this.prisma.set.findMany({
      where: { sealedProducts: { some: {} } },
      select: { code: true, name: true, language: true },
    });
    return resolveSetCodes(sets, requested);
  }
}
