import { Injectable } from '@nestjs/common';
import { cardmarketProductUrl } from '../catalog/cardmarket-url';
import { PrismaService } from '../prisma/prisma.service';
import { defaultSealedLanguage } from '../sealed/sealed-language';

export function reliableMove(row: {
  previous: string;
  current: string;
  previousBasis: string | null;
  currentBasis: string | null;
  previousLow: string | null;
  currentLow: string | null;
}): boolean {
  if (row.previousBasis && row.currentBasis && row.previousBasis !== row.currentBasis) {
    return false;
  }
  if (Number(row.previous) < 1 || Number(row.current) < 1) {
    return false;
  }
  if (Number(row.current) < Number(row.previous) * 0.15) {
    return false;
  }
  return priceFitsLow(row.previous, row.previousLow) && priceFitsLow(row.current, row.currentLow);
}

function priceFitsLow(market: string, low: string | null): boolean {
  if (!low) {
    return true;
  }
  return Number(market) >= Number(low) * 0.5;
}

export type TrendRow = {
  id: string;
  name: string;
  detail: string;
  href: string;
  sourceUrl: string | null;
  previous: string;
  current: string;
  changePercent: string;
};

@Injectable()
export class TrendsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const [cards, sealed] = await Promise.all([this.cardTrends(), this.sealedTrends()]);
    return {
      cards,
      sealed,
      ready: cards.comparedOn !== null || sealed.comparedOn !== null,
    };
  }

  private async cardTrends() {
    const days = await this.prisma.$queryRaw<Array<{ capturedOn: Date }>>`
      SELECT DISTINCT "capturedOn"
      FROM "PriceHistory"
      WHERE currency = 'EUR'
      ORDER BY "capturedOn" DESC
      LIMIT 2
    `;
    if (days.length < 2 || !days[0] || !days[1]) {
      return { comparedOn: null, previousOn: null, rises: [], falls: [] };
    }
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        setName: string;
        previous: string;
        current: string;
        changePercent: string;
        previousBasis: string | null;
        currentBasis: string | null;
        previousLow: string | null;
        currentLow: string | null;
        cardmarketProductId: number | null;
        language: string;
      }>
    >`
      SELECT c.id,
             c.name,
             s.name AS "setName",
             s.language AS language,
             cv."cardmarketProductId" AS "cardmarketProductId",
             previous.market::text AS previous,
             latest.market::text AS current,
             ROUND(((latest.market - previous.market) / previous.market) * 100, 2)::text AS "changePercent",
             previous."priceBasis" AS "previousBasis",
             latest."priceBasis" AS "currentBasis",
             previous.low::text AS "previousLow",
             latest.low::text AS "currentLow"
      FROM "PriceHistory" latest
      JOIN "PriceHistory" previous
        ON previous."cardVariantId" = latest."cardVariantId"
       AND previous."providerId" = latest."providerId"
       AND previous.currency = latest.currency
       AND previous."conditionCode" = latest."conditionCode"
      JOIN "CardVariant" cv ON cv.id = latest."cardVariantId"
      JOIN "Card" c ON c.id = cv."cardId"
      JOIN "Set" s ON s.id = c."setId"
      WHERE latest.currency = 'EUR'
        AND latest."capturedOn" = ${days[0].capturedOn}
        AND previous."capturedOn" = ${days[1].capturedOn}
        AND previous.market > 0
        AND latest.market <> previous.market
        AND (
          previous."priceBasis" IS NULL
          OR latest."priceBasis" IS NULL
          OR previous."priceBasis" = latest."priceBasis"
        )
        AND (latest.low IS NULL OR latest.market >= latest.low * 0.5)
        AND (previous.low IS NULL OR previous.market >= previous.low * 0.5)
        AND latest.market >= 1
        AND previous.market >= 1
        AND (latest.market >= previous.market OR latest.market >= previous.market * 0.15)
      ORDER BY ABS((latest.market - previous.market) / previous.market) DESC
    `;
    return this.split(rows.filter(reliableMove), days[0].capturedOn, days[1].capturedOn, (row) => ({
      id: row.id,
      name: row.name,
      detail: row.setName,
      href: `/cards/${row.id}`,
      sourceUrl: cardmarketProductUrl(row.cardmarketProductId, { language: row.language }),
      previous: Number(row.previous).toFixed(2),
      current: Number(row.current).toFixed(2),
      changePercent: Number(row.changePercent).toFixed(2),
    }));
  }

  private async sealedTrends() {
    const days = await this.prisma.$queryRaw<Array<{ capturedOn: Date }>>`
      SELECT DISTINCT "capturedOn"
      FROM "SealedPriceHistory"
      WHERE currency = 'EUR'
      ORDER BY "capturedOn" DESC
      LIMIT 2
    `;
    if (days.length < 2 || !days[0] || !days[1]) {
      return { comparedOn: null, previousOn: null, rises: [], falls: [] };
    }
    const rows = await this.prisma.$queryRaw<
      Array<{
        id: string;
        name: string;
        category: string;
        previous: string;
        current: string;
        changePercent: string;
        previousBasis: string | null;
        currentBasis: string | null;
        previousLow: string | null;
        currentLow: string | null;
        cardmarketProductId: number;
        language: string | null;
      }>
    >`
      SELECT p.id,
             p.name,
             p.category,
             s.language AS language,
             p."cardmarketProductId" AS "cardmarketProductId",
             previous.market::text AS previous,
             latest.market::text AS current,
             ROUND(((latest.market - previous.market) / previous.market) * 100, 2)::text AS "changePercent",
             previous."priceBasis" AS "previousBasis",
             latest."priceBasis" AS "currentBasis",
             previous.low::text AS "previousLow",
             latest.low::text AS "currentLow"
      FROM "SealedPriceHistory" latest
      JOIN "SealedPriceHistory" previous
        ON previous."sealedProductId" = latest."sealedProductId"
       AND previous."providerId" = latest."providerId"
       AND previous.currency = latest.currency
      JOIN "SealedProduct" p ON p.id = latest."sealedProductId"
      LEFT JOIN "Set" s ON s.id = p."setId"
      WHERE latest.currency = 'EUR'
        AND latest."capturedOn" = ${days[0].capturedOn}
        AND previous."capturedOn" = ${days[1].capturedOn}
        AND previous.market > 0
        AND latest.market <> previous.market
        AND (
          previous."priceBasis" IS NULL
          OR latest."priceBasis" IS NULL
          OR previous."priceBasis" = latest."priceBasis"
        )
        AND (latest.low IS NULL OR latest.market >= latest.low * 0.5)
        AND (previous.low IS NULL OR previous.market >= previous.low * 0.5)
        AND latest.market >= 1
        AND previous.market >= 1
        AND (latest.market >= previous.market OR latest.market >= previous.market * 0.15)
      ORDER BY ABS((latest.market - previous.market) / previous.market) DESC
    `;
    return this.split(rows.filter(reliableMove), days[0].capturedOn, days[1].capturedOn, (row) => ({
      id: row.id,
      name: row.name,
      detail: row.category,
      href: `/sealed/${row.id}`,
      sourceUrl: cardmarketProductUrl(row.cardmarketProductId, {
        language: defaultSealedLanguage(row.name, row.language),
      }),
      previous: Number(row.previous).toFixed(2),
      current: Number(row.current).toFixed(2),
      changePercent: Number(row.changePercent).toFixed(2),
    }));
  }

  private split<T extends { changePercent: string }>(
    rows: T[],
    comparedOn: Date,
    previousOn: Date,
    present: (row: T) => TrendRow,
  ) {
    const presented = rows.map(present);
    const rises = presented
      .filter((row) => Number(row.changePercent) > 0)
      .sort((left, right) => Number(right.changePercent) - Number(left.changePercent))
      .slice(0, 10);
    const falls = presented
      .filter((row) => Number(row.changePercent) < 0)
      .sort((left, right) => Number(left.changePercent) - Number(right.changePercent))
      .slice(0, 10);
    return {
      comparedOn: comparedOn.toISOString().slice(0, 10),
      previousOn: previousOn.toISOString().slice(0, 10),
      rises,
      falls,
    };
  }
}
