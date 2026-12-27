import { chooseComparisonDay, historyPrice } from '../../src/refresh/history-backfill';

describe('history backfill', () => {
  it('chooses the archived day closest to one month before the latest reading', () => {
    expect(
      chooseComparisonDay('2026-12-25', ['2026-11-20', '2026-11-26', '2026-12-01', '2026-12-25']),
    ).toBe('2026-11-26');
  });

  it('reads the archived trend, then the low price', () => {
    expect(historyPrice(['2026-11-26', 70, 119.22])).toMatchObject({
      market: '119.22',
      basis: 'TREND',
    });
    expect(historyPrice(['2026-11-26', 70, null])).toMatchObject({
      market: '70.00',
      basis: 'LOW',
    });
  });
});
