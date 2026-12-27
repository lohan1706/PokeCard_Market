import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { groupSets, resolveSetCodes } from '../catalog/set-group';
import { fetchSealedImage } from './sealed-image';
import { cardmarketProductUrl } from '../catalog/cardmarket-url';
import { visibleSealedMarket } from '../refresh/reference-price';
import { defaultSealedLanguage, sealedLanguages, sealedMatchKey } from './sealed-language';

export type SealedQuery = {
  name?: string;
  set?: string;
  category?: string;
  language?: string;
  direction: 'asc' | 'desc';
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
    const skip = (query.page - 1) * query.pageSize;
    const direction = Prisma.raw(query.direction === 'desc' ? 'DESC' : 'ASC');
    const filters = Prisma.sql`
      ${query.name ? Prisma.sql`sp.name ILIKE ${`%${query.name}%`}` : Prisma.sql`TRUE`}
      AND ${query.category ? Prisma.sql`sp.category = ${query.category}` : Prisma.sql`TRUE`}
      AND ${
        setCodes
          ? setCodes.length === 0
            ? Prisma.sql`FALSE`
            : Prisma.sql`s.code IN (${Prisma.join(setCodes)})`
          : Prisma.sql`TRUE`
      }
      AND ${query.language ? Prisma.sql`s.language = ${query.language}` : Prisma.sql`TRUE`}
    `;
    const [total, idRows] = await Promise.all([
      this.prisma.sealedProduct.count({ where }),
      this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT sp.id
        FROM "SealedProduct" sp
        LEFT JOIN "Set" s ON s.id = sp."setId"
        LEFT JOIN "SealedPrice" p ON p."sealedProductId" = sp.id AND p.currency = 'EUR' AND p.market >= 0.10
        WHERE ${filters}
        ORDER BY p.market ${direction} NULLS LAST, sp.name ASC
        LIMIT ${query.pageSize} OFFSET ${skip}
      `,
    ]);
    const ids = idRows.map((row) => row.id);
    const found = ids.length
      ? await this.prisma.sealedProduct.findMany({
          where: { id: { in: ids } },
          include: {
            set: { select: { code: true, name: true, language: true } },
            prices: {
              where: { currency: 'EUR' },
              orderBy: { capturedOn: 'desc' },
              take: 1,
            },
          },
        })
      : [];
    const byId = new Map(found.map((item) => [item.id, item]));
    const items = ids.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });

    return {
      items: items.map((item) => {
        const price = item.prices[0];
        const market = visibleSealedMarket(price ? price.market.toFixed(2) : null);
        return {
          id: item.id,
          name: item.name,
          category: item.category,
          cardmarketProductId: item.cardmarketProductId,
          imageUrl: `/api/v1/sealed/${item.id}/image`,
          set: item.set,
          market,
          low: market && price?.low ? price.low.toFixed(2) : null,
          currency: market ? 'EUR' : null,
          priceBasis: market ? (price?.priceBasis ?? null) : null,
          capturedOn: market && price ? price.capturedOn.toISOString().slice(0, 10) : null,
          source: market ? 'Cardmarket' : null,
        };
      }),
      page: query.page,
      pageSize: query.pageSize,
      total,
      pageCount: total === 0 ? 0 : Math.ceil(total / query.pageSize),
    };
  }

  async detail(id: string, language?: string) {
    const item = await this.prisma.sealedProduct.findUnique({
      where: { id },
      include: {
        set: { select: { code: true, name: true, language: true } },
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
    const family = await this.languageFamily(item);
    const requested = language?.trim() || defaultSealedLanguage(item.name, item.set?.language);
    const selected =
      family.find((entry) => entry.language === requested) ??
      family.find((entry) => entry.id === item.id) ??
      family[0];
    const current =
      selected?.id === item.id ? item : await this.loadDetail(selected?.id ?? item.id);
    if (!current) {
      throw new NotFoundException('Produit scellé introuvable');
    }
    const price = current.prices[0];
    const market = visibleSealedMarket(price ? price.market.toFixed(2) : null);
    return {
      id: current.id,
      name: current.name,
      category: current.category,
      cardmarketProductId: current.cardmarketProductId,
      imageUrl: `/api/v1/sealed/${current.id}/image`,
      set: current.set,
      language: selected?.language ?? defaultSealedLanguage(current.name, current.set?.language),
      languages: family.map((entry) => ({
        language: entry.language,
        id: entry.id,
        market: entry.market,
      })),
      market,
      currency: market ? 'EUR' : null,
      capturedOn: market && price ? price.capturedOn.toISOString().slice(0, 10) : null,
      sourceUrl: cardmarketProductUrl(current.cardmarketProductId, {
        language: selected?.language ?? defaultSealedLanguage(current.name, current.set?.language),
      }),
    };
  }

  async image(id: string) {
    const item = await this.prisma.sealedProduct.findUnique({
      where: { id },
      select: { category: true, cardmarketProductId: true },
    });
    if (!item) {
      throw new NotFoundException('Produit scellé introuvable');
    }
    const image = await fetchSealedImage(item.category, item.cardmarketProductId);
    if (!image) {
      throw new NotFoundException('Image du produit indisponible');
    }
    return image;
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
      points: item.priceHistory.flatMap((point) => {
        const amount = visibleSealedMarket(point.market.toFixed(2));
        return amount
          ? [{ date: point.capturedOn.toISOString().slice(0, 10), amount, basis: point.priceBasis }]
          : [];
      }),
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

  private async loadDetail(id: string) {
    return this.prisma.sealedProduct.findUnique({
      where: { id },
      include: {
        set: { select: { code: true, name: true, language: true } },
        prices: {
          where: { currency: 'EUR' },
          orderBy: { capturedOn: 'desc' },
          take: 1,
        },
      },
    });
  }

  private async languageFamily(item: {
    id: string;
    name: string;
    category: string;
    set: { language: string } | null;
  }) {
    const key = sealedMatchKey(item.name, item.category);
    const candidates = await this.prisma.sealedProduct.findMany({
      where: { category: item.category },
      select: {
        id: true,
        name: true,
        category: true,
        set: { select: { language: true } },
        prices: {
          where: { currency: 'EUR' },
          orderBy: { capturedOn: 'desc' },
          take: 1,
          select: { market: true },
        },
      },
    });
    const family = new Map<string, { language: string; id: string; market: string | null }>();
    for (const candidate of candidates) {
      if (sealedMatchKey(candidate.name, candidate.category) !== key) {
        continue;
      }
      const market = visibleSealedMarket(candidate.prices[0]?.market.toFixed(2) ?? null);
      for (const language of sealedLanguages(candidate.name, candidate.set?.language)) {
        if (!family.has(language) || candidate.id === item.id) {
          family.set(language, { language, id: candidate.id, market });
        }
      }
    }
    const order = ['fr', 'en', 'it', 'ja', 'zh'];
    return [...family.values()].sort(
      (left, right) => order.indexOf(left.language) - order.indexOf(right.language),
    );
  }

  private async matchingSetCodes(requested: string): Promise<string[]> {
    const sets = await this.prisma.set.findMany({
      where: { sealedProducts: { some: {} } },
      select: { code: true, name: true, language: true },
    });
    return resolveSetCodes(sets, requested);
  }
}
