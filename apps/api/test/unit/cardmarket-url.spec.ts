import { cardmarketProductUrl } from '../../src/catalog/cardmarket-url';

describe('cardmarket product url', () => {
  it('filters a French card to French offers', () => {
    expect(cardmarketProductUrl(275878, { language: 'fr' })).toBe(
      'https://www.cardmarket.com/fr/Pokemon/Products?idProduct=275878&language=2',
    );
  });

  it('adds the collection condition as a minimum grade', () => {
    expect(cardmarketProductUrl(275878, { language: 'fr', condition: 'NM' })).toBe(
      'https://www.cardmarket.com/fr/Pokemon/Products?idProduct=275878&language=2&minCondition=2',
    );
  });

  it('returns null when the product id is missing', () => {
    expect(cardmarketProductUrl(null, { language: 'fr' })).toBeNull();
  });
});
