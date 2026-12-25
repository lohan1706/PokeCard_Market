import { describe, expect, it } from 'vitest';
import { bestSearchOption, resolveSearchValue, type SearchOption } from './search-select';

const sets: SearchOption[] = [
  { value: 'sv03.5', label: '151', keywords: 'sv03.5 151' },
  { value: 'base1', label: 'Base Set', keywords: 'base1 Base Set Set de Base' },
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

  it('clears the filter when the field is emptied', () => {
    expect(resolveSearchValue(sets, '  ', 'base1')).toBe('');
  });
});
