import { Injectable } from '@nestjs/common';
import { TrendsService, type TrendRow } from '../trends/trends.service';

export type DealRow = TrendRow & {
  kind: 'card' | 'sealed';
};

function uniqueDeals(rows: DealRow[]): DealRow[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.href}|${row.previous}|${row.current}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

@Injectable()
export class DealsService {
  constructor(private readonly trends: TrendsService) {}

  async list() {
    const trends = await this.trends.list();
    const cardFalls = uniqueDeals(
      trends.cards.falls.map((row) => ({ ...row, kind: 'card' as const })),
    );
    const sealedFalls = uniqueDeals(
      trends.sealed.falls.map((row) => ({ ...row, kind: 'sealed' as const })),
    );
    const items = [...cardFalls, ...sealedFalls].sort(
      (left, right) => Number(left.changePercent) - Number(right.changePercent),
    );

    return {
      ready: trends.ready,
      cards: {
        comparedOn: trends.cards.comparedOn,
        previousOn: trends.cards.previousOn,
        falls: cardFalls,
      },
      sealed: {
        comparedOn: trends.sealed.comparedOn,
        previousOn: trends.sealed.previousOn,
        falls: sealedFalls,
      },
      items,
    };
  }
}
