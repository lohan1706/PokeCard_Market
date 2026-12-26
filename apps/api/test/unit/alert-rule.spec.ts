import { alertReached } from '../../src/alerts/alert-rule';

describe('alert rule', () => {
  it('triggers below and above the threshold', () => {
    expect(alertReached('BELOW', 140, 150)).toBe(true);
    expect(alertReached('BELOW', 150, 150)).toBe(true);
    expect(alertReached('BELOW', 151, 150)).toBe(false);
    expect(alertReached('ABOVE', 200, 200)).toBe(true);
    expect(alertReached('ABOVE', 199, 200)).toBe(false);
  });
});
