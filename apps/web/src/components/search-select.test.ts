import { describe, expect, it } from 'vitest';
import { bestSearchOption, resolveSearchValue, type SearchOption } from './search-select';

const sets: SearchOption[] = [
  { value: 'sv03.5', label: '151', keywords: 'sv03.5 151' },
  { value: 'base1', label: 'Base Set', keywords: 'base1 Base Set Set de Base' },
  {
    value: '30th',
    label: '30th Celebration',
    keywords: '30th 30th Celebration 30ᵉ Anniversaire 30th CELEBRATION 30 ans 30ans',
  },
  {
    value: 'MF',
    label: '30th CELEBRATION プレミアムデッキセット エーフィ・ブラッキー',
    keywords: 'MF 30th CELEBRATION プレミアムデッキセット',
  },
];

describe('search select matching', () => {
  it('suggests 151 when the query is 15', () => {
    expect(bestSearchOption(sets, '15')?.value).toBe('sv03.5');
    expect(resolveSearchValue(sets, '15', '')).toBe('sv03.5');
  });

  it('keeps an exact selected label', () => {
    expect(resolveSearchValue(sets, 'Base Set', 'base1')).toBe('base1');
    expect(resolveSearchValue(sets, 'Set de Base', '')).toBe('base1');
  });

  it('finds 30th Celebration when the query is 30 celebrations', () => {
    expect(bestSearchOption(sets, '30 celebrations')?.value).toBe('30th');
    expect(bestSearchOption(sets, '30 celebrations')?.label).toBe('30th Celebration');
    expect(resolveSearchValue(sets, '30 celebrations', '')).toBe('30th');
    expect(resolveSearchValue(sets, '30e anniversaire', '')).toBe('30th');
    expect(resolveSearchValue(sets, '30 ans', '')).toBe('30th');
  });

  it('clears the filter when the field is emptied', () => {
    expect(resolveSearchValue(sets, '  ', 'base1')).toBe('');
  });
});
