import {
  defaultSealedLanguage,
  sealedLanguages,
  sealedMatchKey,
} from '../../src/sealed/sealed-language';

describe('sealed language', () => {
  it('treats a western booster as French, English and Italian', () => {
    expect(sealedLanguages('30th Celebration Booster', 'fr')).toEqual(['fr', 'en', 'it']);
    expect(defaultSealedLanguage('30th Celebration Booster', 'fr')).toBe('fr');
  });

  it('matches the same booster across western, Japanese and Chinese names', () => {
    const western = sealedMatchKey('30th Celebration Booster', 'Pokémon Booster');
    expect(sealedMatchKey('30th Celebration JP Booster', 'Pokémon Booster')).toBe(western);
    expect(sealedMatchKey('30th Celebration Simplified Chinese Booster', 'Pokémon Booster')).toBe(
      western,
    );
    expect(sealedMatchKey('Pokémon Card 151 Booster', 'Pokémon Booster')).toBe(
      sealedMatchKey('151 Booster', 'Pokémon Booster'),
    );
  });

  it('keeps a classic collection booster separate from the regular booster', () => {
    expect(
      sealedMatchKey('30th Celebration Classic Collection Booster', 'Pokémon Booster'),
    ).not.toBe(sealedMatchKey('30th Celebration Booster', 'Pokémon Booster'));
  });
});
