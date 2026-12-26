import { reliableMove } from '../../src/trends/trends.service';

describe('reliable price moves', () => {
  it('rejects a trend far below the lowest offer and a change of price basis', () => {
    expect(
      reliableMove({
        previous: '101.18',
        current: '0.02',
        previousBasis: 'TREND',
        currentBasis: 'TREND',
        previousLow: '49.99',
        currentLow: '52.95',
      }),
    ).toBe(false);
    expect(
      reliableMove({
        previous: '50000.00',
        current: '600.00',
        previousBasis: 'LOW',
        currentBasis: 'AVG',
        previousLow: '50000.00',
        currentLow: '50000.00',
      }),
    ).toBe(false);
    expect(
      reliableMove({
        previous: '157.70',
        current: '151.35',
        previousBasis: 'TREND',
        currentBasis: 'TREND',
        previousLow: '139.00',
        currentLow: '139.00',
      }),
    ).toBe(true);
    expect(
      reliableMove({
        previous: '4.08',
        current: '0.02',
        previousBasis: 'TREND',
        currentBasis: 'TREND',
        previousLow: '0.02',
        currentLow: '0.02',
      }),
    ).toBe(false);
    expect(
      reliableMove({
        previous: '30.95',
        current: '1.32',
        previousBasis: 'TREND',
        currentBasis: 'TREND',
        previousLow: '0.20',
        currentLow: '0.20',
      }),
    ).toBe(false);
  });
});
