import { applyConditionPrice } from '../../src/catalog/condition-price';
import { presentCard } from '../../src/catalog/catalog.presenter';
import { escapeLike, likePattern, normalizeCatalogQuery } from '../../src/catalog/catalog.query';

describe('catalog query', () => {
  it('applies defaults and ignores blank filters', () => {
    expect(
      normalizeCatalogQuery({
        name: '  ',
        page: 0,
        pageSize: 500,
        sort: 'nope',
      }),
    ).toEqual({
      name: undefined,
      set: undefined,
      rarity: undefined,
      language: undefined,
      variant: undefined,
      condition: undefined,
      sort: 'price',
      direction: 'asc',
      page: 1,
      pageSize: 48,
    });
  });

  it('keeps an explicit direction and escapes like wildcards', () => {
    expect(
      normalizeCatalogQuery({ sort: 'release', direction: 'asc', page: 2, pageSize: 8 }),
    ).toMatchObject({
      sort: 'release',
      direction: 'asc',
      page: 2,
      pageSize: 8,
    });
    expect(escapeLike('100%_\\')).toBe('100\\%\\_\\\\');
    expect(likePattern('lum')).toBe('%lum%');
  });
});

describe('presentCard', () => {
  it('uses the lowest positive market and formats the day in UTC', () => {
    const card = presentCard({
      id: 'card-1',
      name: 'Voltige',
      number: '012',
      rarity: 'Uncommon',
      supertype: 'Pokémon',
      subtypes: ['Basic'],
      hp: 80,
      imageUrl: null,
      set: {
        code: 'LUM1',
        name: 'Lumen Démo',
        language: 'fr',
        series: 'Série démo',
        releaseDate: new Date('2024-02-02T00:00:00.000Z'),
      },
      variants: [
        {
          cardmarketProductId: null,
          variant: { code: 'REVERSE', name: 'Reverse' },
          prices: [
            {
              market: { toString: () => '1.7' },
              low: { toString: () => '1.53' },
              mid: null,
              high: { toString: () => '1.90' },
              currency: 'USD',
              capturedOn: new Date('2026-10-05T00:00:00.000Z'),
              provider: { code: 'SEED', name: 'Jeu de démonstration' },
            },
          ],
        },
        {
          cardmarketProductId: null,
          variant: { code: 'NORMAL', name: 'Normale' },
          prices: [
            {
              market: { toString: () => '1.15' },
              low: null,
              mid: null,
              high: null,
              currency: 'USD',
              capturedOn: new Date('2026-10-05T00:00:00.000Z'),
              provider: { code: 'SEED', name: 'Jeu de démonstration' },
            },
          ],
        },
      ],
    });

    expect(card.market).toEqual({ amount: '1.15', currency: 'USD' });
    expect(card.imageUrl).toBeNull();
    expect(card.set.releaseDate).toBe('2024-02-02');
    expect(card.variants.map((variant) => variant.market)).toEqual(['1.70', '1.15']);
    expect(card.variants[0]?.source).toBe('Jeu de démonstration');
  });

  it('keeps a EUR price ahead of a USD row and falls back when EUR is absent', () => {
    const shared = {
      id: 'card-2',
      name: 'Élektek',
      number: '20',
      rarity: 'Rare',
      supertype: 'Pokémon',
      subtypes: [],
      hp: 70,
      imageUrl: 'https://assets.tcgdex.net/fr/base/base1/20/high.webp',
      set: {
        code: 'base1',
        name: 'Set de Base',
        language: 'fr',
        series: 'Base',
        releaseDate: new Date('1999-01-09T00:00:00.000Z'),
      },
    };
    const withUsd = presentCard({
      ...shared,
      variants: [
        {
          cardmarketProductId: null,
          variant: { code: 'NORMAL', name: 'Normale' },
          prices: [
            {
              market: { toString: () => '9.91' },
              low: null,
              mid: null,
              high: null,
              currency: 'EUR',
              capturedOn: new Date('2026-10-04T00:00:00.000Z'),
              provider: { code: 'TCGDEX', name: 'TCGdex' },
            },
            {
              market: { toString: () => '9.71' },
              low: null,
              mid: null,
              high: null,
              currency: 'USD',
              capturedOn: new Date('2026-10-04T00:00:00.000Z'),
              provider: { code: 'TCGDEX', name: 'TCGdex' },
            },
          ],
        },
      ],
    });
    expect(withUsd.market).toEqual({ amount: '9.91', currency: 'EUR' });
    expect(withUsd.imageUrl).toBe('https://assets.tcgdex.net/fr/base/base1/20/high.webp');

    const eurOnly = presentCard({
      ...shared,
      variants: [
        {
          cardmarketProductId: null,
          variant: { code: 'NORMAL', name: 'Normale' },
          prices: [
            {
              market: { toString: () => '4.20' },
              low: null,
              mid: null,
              high: null,
              currency: 'EUR',
              capturedOn: new Date('2026-10-04T00:00:00.000Z'),
              provider: { code: 'TCGDEX', name: 'TCGdex' },
            },
          ],
        },
      ],
    });
    expect(eurOnly.market).toEqual({ amount: '4.20', currency: 'EUR' });
  });

  it('estimates a lower price for a worn card', () => {
    expect(applyConditionPrice('349.06', '1.0000')).toBe('349.06');
    expect(applyConditionPrice('349.06', '0.2000')).toBe('69.81');
  });
});
