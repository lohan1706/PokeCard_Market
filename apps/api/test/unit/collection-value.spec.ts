import {
  cardUnitPrice,
  changePercent,
  lineTotal,
  previousPoint,
} from '../../src/collection/collection-value';

describe('collection value', () => {
  it('applies the condition coefficient and the quantity', () => {
    expect(cardUnitPrice('10.00', '0.8500')).toBe('8.50');
    expect(lineTotal('8.50', 2)).toBe('17.00');
  });

  it('computes the percentage gained or lost', () => {
    expect(changePercent('110.00', '100.00')).toBe('10.00');
    expect(changePercent('90.00', '100.00')).toBe('-10.00');
  });

  it('uses the latest price before the current day', () => {
    expect(
      previousPoint(
        [
          { date: '2026-12-18', amount: '9.00' },
          { date: '2026-12-25', amount: '10.00' },
        ],
        '2026-12-25',
      ),
    ).toEqual({ date: '2026-12-18', amount: '9.00' });
  });
});
