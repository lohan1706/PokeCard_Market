const LANGUAGE_PREFIX = /^(en|it|ja|zh)-/i;
const KEY_ALIASES: Record<string, string> = {
  SV2a: 'sv03.5',
};

export function canonicalSetKey(code: string): string {
  const stripped = code.replace(LANGUAGE_PREFIX, '');
  return KEY_ALIASES[stripped] ?? stripped;
}
