import { setLogoFromCardImage } from '../../src/sealed/sealed-image';

describe('sealed image', () => {
  it('builds a set logo url from a card image', () => {
    expect(setLogoFromCardImage('https://assets.tcgdex.net/fr/sv/sv03.5/001/high.webp')).toBe(
      'https://assets.tcgdex.net/fr/sv/sv03.5/logo.webp',
    );
  });

  it('ignores images that are not hosted by TCGdex', () => {
    expect(setLogoFromCardImage('https://example.test/card.webp')).toBeNull();
  });
});
