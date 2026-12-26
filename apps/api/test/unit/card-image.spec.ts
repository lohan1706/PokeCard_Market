import { cardImageCandidates, cardmarketPrefixes } from '../../src/catalog/card-image';

describe('card image', () => {
  it('falls back from a missing TCGdex scan to the Cardmarket photo', () => {
    const urls = cardImageCandidates({
      imageUrl: 'https://assets.tcgdex.net/fr/me/30th/R/high.webp',
      setCode: '30th',
      number: 'R',
      cardmarketProductIds: [909509],
    });
    expect(urls[0]).toBe('https://assets.tcgdex.net/fr/me/30th/R/high.webp');
    expect(urls).toContain('https://assets.tcgdex.net/zh-tw/me/30th/R/high.webp');
    expect(urls).toContain('https://product-images.s3.cardmarket.com/51/30C/909509/909509.jpg');
  });

  it('tries the Chinese set code with the Cardmarket casing', () => {
    expect(cardmarketPrefixes('zh-S10D')).toContain('s10D');
  });
});
