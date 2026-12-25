const WESTERN_LANGUAGES = ['fr', 'en', 'it'] as const;

export function sealedLanguages(name: string, setLanguage?: string | null): string[] {
  const detected = detectSealedLanguage(name, setLanguage);
  if (detected === 'ja' || detected === 'zh') {
    return [detected];
  }
  if (detected === 'other') {
    return [];
  }
  return [...WESTERN_LANGUAGES];
}

export function sealedMatchKey(name: string, category: string): string {
  let key = name.toLowerCase();
  key = key.replace(/^pokémon card\s+/, '');
  key = key.replace(/\b(jp|japanese|japonais)\b/g, ' ');
  key = key.replace(/\b(simplified chinese|traditional chinese|chinese|chinois)\b/g, ' ');
  key = key.replace(/\s+/g, ' ').trim();
  return `${category}|${key}`;
}

export function defaultSealedLanguage(name: string, setLanguage?: string | null): string {
  const languages = sealedLanguages(name, setLanguage);
  if (languages.includes('ja') || languages.includes('zh')) {
    return languages[0] ?? 'fr';
  }
  if (setLanguage && languages.includes(setLanguage)) {
    return setLanguage;
  }
  return languages[0] ?? 'fr';
}

function detectSealedLanguage(
  name: string,
  setLanguage?: string | null,
): 'ja' | 'zh' | 'other' | 'west' {
  const lower = name.toLowerCase();
  if (/\bjp\b|japanese|japonais|pokémon card /.test(lower) || setLanguage === 'ja') {
    return 'ja';
  }
  if (/chinese|chinois|\b151c\b/.test(lower) || setLanguage === 'zh') {
    return 'zh';
  }
  if (/indonesian|thai/.test(lower)) {
    return 'other';
  }
  return 'west';
}
