import { canonicalSetKey, groupSets, resolveSetCodes } from '../../src/catalog/set-group';

const sets = [
  { code: 'sv03.5', name: '151', language: 'fr' },
  { code: 'en-sv03.5', name: '151', language: 'en' },
  { code: 'it-sv03.5', name: '151', language: 'it' },
  { code: 'ja-SV2a', name: 'ポケモンカード151', language: 'ja' },
  { code: 'zh-SV2a', name: '寶可夢卡牌151', language: 'zh' },
  { code: 'base1', name: 'Set de Base', language: 'fr' },
  { code: 'en-base1', name: 'Base Set', language: 'en' },
];

describe('set grouping', () => {
  it('uses one canonical key for language variants of the same extension', () => {
    expect(canonicalSetKey('en-sv03.5')).toBe('sv03.5');
    expect(canonicalSetKey('ja-SV2a')).toBe('sv03.5');
    expect(canonicalSetKey('base1')).toBe('base1');
  });

  it('exposes a single 151 entry with the English name', () => {
    const grouped = groupSets(sets);
    const expansion = grouped.find((set) => set.code === 'sv03.5');
    expect(grouped.filter((set) => set.name === '151' || set.code === 'sv03.5')).toHaveLength(1);
    expect(expansion?.name).toBe('151');
    expect(expansion?.languages).toEqual(['en', 'fr', 'it', 'ja', 'zh']);
    expect(expansion?.labels.fr).toBe('151');
    expect(expansion?.labels.ja).toBe('ポケモンカード151');
  });

  it('resolves every language code of 151 from the canonical key', () => {
    expect(resolveSetCodes(sets, 'sv03.5').sort()).toEqual(
      ['en-sv03.5', 'it-sv03.5', 'ja-SV2a', 'sv03.5', 'zh-SV2a'].sort(),
    );
    expect(resolveSetCodes(sets, 'en-sv03.5')).toEqual(resolveSetCodes(sets, 'sv03.5'));
  });
});
