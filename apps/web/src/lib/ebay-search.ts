const LANGUAGE_WORDS: Record<string, string> = {
  fr: 'français',
  en: 'anglais',
  it: 'italien',
  ja: 'japonais',
  zh: 'chinois',
};

const EBAY_CONDITIONS: Record<string, string> = {
  MT: 'Near Mint ou mieux',
  NM: 'Near Mint ou mieux',
  EX: 'Lightly Played',
  LP: 'Lightly Played',
  GD: 'Moderately Played',
  PL: 'Heavily Played',
  PO: 'Heavily Played',
};

export function ebayConditionLabel(condition: string | null | undefined): string {
  const code = condition?.trim().toUpperCase() ?? '';
  return EBAY_CONDITIONS[code] ?? 'Near Mint ou mieux';
}

export function ebaySearchUrl(input: {
  query: string;
  language?: string | null;
  condition?: string | null;
  sealed?: boolean;
  sold?: boolean;
}): string {
  const words = [input.query.trim()];
  const language = input.language ? LANGUAGE_WORDS[input.language] : undefined;
  if (language) {
    words.push(language);
  }
  if (input.sealed) {
    words.push('neuf');
  } else {
    words.push(ebayConditionLabel(input.condition));
  }
  const params = new URLSearchParams({
    _nkw: words.filter(Boolean).join(' '),
    LH_Auction: '1',
  });
  if (input.sold) {
    params.set('LH_Sold', '1');
    params.set('LH_Complete', '1');
  }
  return `https://www.ebay.fr/sch/i.html?${params.toString()}`;
}
