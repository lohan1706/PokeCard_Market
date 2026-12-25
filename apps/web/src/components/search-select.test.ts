import { describe, expect, it } from 'vitest';
import { bestSearchOption, resolveSearchValue, type SearchOption } from './search-select';

const sets: SearchOption[] = [
  { value: 'sv03.5', label: '151 · Français', keywords: 'sv03.5 151 fr Français' },
  { value: 'base1', label: 'Set de Base · Français', keywords: 'base1 Set de Base fr' },
  { value: 'en-sv03.5', label: '151 · Anglais', keywords: 'en-sv03.5 151 en Anglais' },
];

describe('search select matching', () => {
  it('suggests 151 when the query is 15', () => {
    expect(bestSearchOption(sets, '15')?.label).toMatch(/^151/);
    expect(resolveSearchValue(sets, '15', '')).toMatch(/sv03\.5$/);
  });

  it('keeps an exact selected label', () => {
    expect(resolveSearchValue(sets, 'Set de Base · Français', 'base1')).toBe('base1');
  });

  it('clears the filter when the field is emptied', () => {
    expect(resolveSearchValue(sets, '  ', 'base1')).toBe('');
  });
});
