const LANGUAGE_PREFIX = /^(en|it|ja|zh)-/i;
const KEY_ALIASES: Record<string, string> = {
  SV2a: 'sv03.5',
};

export function canonicalSetKey(code: string): string {
  const stripped = code.replace(LANGUAGE_PREFIX, '');
  return KEY_ALIASES[stripped] ?? stripped;
}

const SET_SEARCH_ALIASES: Record<string, string[]> = {
  '30th': ['30 ans', '30ans', '30e anniversaire'],
  '30th-c': ['30 ans', '30ans', '30e anniversaire classique'],
  cel25: ['25 ans', '25ans'],
  cel25cc: ['25 ans', '25ans'],
};

export function setSearchKeywords(set: { code: string; name: string; names?: string[] }): string {
  return [set.code, set.name, ...(set.names ?? []), ...(SET_SEARCH_ALIASES[set.code] ?? [])].join(
    ' ',
  );
}
