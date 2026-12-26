import { Injectable } from '@nestjs/common';
import { TrendsService, type TrendRow } from '../trends/trends.service';

export type DealRow = TrendRow & {
  kind: 'card' | 'sealed';
};

@Injectable()
export class DealsService {
  constructor(private readonly trends: TrendsService) {}

  async list() {
    const trends = await this.trends.list();
    const items = [
      ...trends.cards.falls.map((row) => ({ ...row, kind: 'card' as const })),
      ...trends.sealed.falls.map((row) => ({ ...row, kind: 'sealed' as const })),
    ].sort((left, right) => Number(left.changePercent) - Number(right.changePercent));

    return {
      ready: trends.ready,
      cards: {
        comparedOn: trends.cards.comparedOn,
        previousOn: trends.cards.previousOn,
      },
      sealed: {
        comparedOn: trends.sealed.comparedOn,
        previousOn: trends.sealed.previousOn,
      },
      items,
    };
  }
}
