import { guideDay, referencePrice, refreshDue } from '../../src/refresh/reference-price';

describe('reference price', () => {
  it('prefers a positive trend, then average, then low', () => {
    expect(referencePrice({ trend: 349.06, avg: 375.08, low: 80 })).toEqual({
      market: '349.06',
      low: '80.00',
      mid: '375.08',
      basis: 'TREND',
    });
    expect(referencePrice({ trend: 0, avg: 12.5, low: 4 })).toMatchObject({
      market: '12.50',
      basis: 'AVG',
    });
    expect(referencePrice({ trend: null, avg: null, low: 1.2 })).toMatchObject({
      market: '1.20',
      basis: 'LOW',
    });
    expect(referencePrice({ trend: 0, avg: 0, low: 0 })).toBeNull();
  });

  it('reads the guide day and decides when a refresh is due', () => {
    expect(guideDay('2026-12-25T02:46:47+0100').toISOString()).toBe('2026-12-25T00:00:00.000Z');
    const now = new Date('2026-12-26T12:00:00.000Z');
    expect(refreshDue(null, now, 1000)).toBe(true);
    expect(refreshDue(new Date('2026-12-26T11:30:00.000Z'), now, 60 * 60 * 1000)).toBe(false);
    expect(refreshDue(new Date('2026-12-25T11:00:00.000Z'), now, 20 * 60 * 60 * 1000)).toBe(true);
  });
});
