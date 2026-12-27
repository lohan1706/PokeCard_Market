import { describe, expect, it } from 'vitest';
import { ebayConditionLabel, ebaySearchUrl } from './ebay-search';

describe('ebay search url', () => {
  it('maps Cardmarket grades onto the nearest eBay card condition', () => {
    expect(ebayConditionLabel('NM')).toBe('Near Mint ou mieux');
    expect(ebayConditionLabel('EX')).toBe('Lightly Played');
    expect(ebayConditionLabel('GD')).toBe('Moderately Played');
    expect(ebayConditionLabel('PO')).toBe('Heavily Played');
  });

  it('builds a French auction search for a card condition', () => {
    expect(
      ebaySearchUrl({
        query: 'Dracaufeu Set de Base',
        language: 'fr',
        condition: 'NM',
      }),
    ).toBe(
      'https://www.ebay.fr/sch/i.html?_nkw=Dracaufeu+Set+de+Base+fran%C3%A7ais+Near+Mint+ou+mieux&LH_Auction=1',
    );
  });

  it('searches sealed products as new and can limit to sold listings', () => {
    expect(
      ebaySearchUrl({
        query: '30th Celebration Booster',
        language: 'fr',
        sealed: true,
        sold: true,
      }),
    ).toBe(
      'https://www.ebay.fr/sch/i.html?_nkw=30th+Celebration+Booster+fran%C3%A7ais+neuf&LH_Auction=1&LH_Sold=1&LH_Complete=1',
    );
  });
});
