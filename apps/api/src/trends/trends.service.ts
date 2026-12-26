import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type TrendRow = {
  id: string;
  name: string;
  detail: string;
  href: string;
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
      }>
    >`
      SELECT c.id,
             c.name,
             s.name AS "setName",
             previous.market::text AS previous,
             latest.market::text AS current,
             ROUND(((latest.market - previous.market) / previous.market) * 100, 2)::text AS "changePercent"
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
      ORDER BY ABS((latest.market - previous.market) / previous.market) DESC
      LIMIT 200
    `;
    return this.split(rows, days[0].capturedOn, days[1].capturedOn, (row) => ({
      id: row.id,
      name: row.name,
      detail: row.setName,
      href: `/cards/${row.id}`,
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
      }>
    >`
      SELECT p.id,
             p.name,
             p.category,
             previous.market::text AS previous,
             latest.market::text AS current,
             ROUND(((latest.market - previous.market) / previous.market) * 100, 2)::text AS "changePercent"
      FROM "SealedPriceHistory" latest
      JOIN "SealedPriceHistory" previous
        ON previous."sealedProductId" = latest."sealedProductId"
       AND previous."providerId" = latest."providerId"
       AND previous.currency = latest.currency
      JOIN "SealedProduct" p ON p.id = latest."sealedProductId"
      WHERE latest.currency = 'EUR'
        AND latest."capturedOn" = ${days[0].capturedOn}
        AND previous."capturedOn" = ${days[1].capturedOn}
        AND previous.market > 0
        AND latest.market <> previous.market
      ORDER BY ABS((latest.market - previous.market) / previous.market) DESC
      LIMIT 200
    `;
    return this.split(rows, days[0].capturedOn, days[1].capturedOn, (row) => ({
      id: row.id,
      name: row.name,
      detail: row.category,
      href: `/sealed/${row.id}`,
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
