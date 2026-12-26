const LANGUAGE_IDS: Record<string, number> = {
  en: 1,
  fr: 2,
  de: 3,
  es: 4,
  it: 5,
  zh: 6,
  ja: 7,
  pt: 8,
  'zh-tw': 11,
};

const MIN_CONDITIONS: Record<string, number> = {
  MT: 1,
  NM: 2,
  EX: 3,
  GD: 4,
  LP: 5,
  PL: 6,
  PO: 7,
};

export function cardmarketProductUrl(
  productId: number | null | undefined,
  options?: { language?: string | null; condition?: string | null },
): string | null {
  if (!productId) {
    return null;
  }
  const params = new URLSearchParams({ idProduct: String(productId) });
  const language = options?.language?.trim().toLowerCase();
  const languageId = language ? LANGUAGE_IDS[language] : undefined;
  if (languageId) {
    params.set('language', String(languageId));
  }
  const condition = options?.condition?.trim().toUpperCase();
  const minCondition = condition ? MIN_CONDITIONS[condition] : undefined;
  if (minCondition) {
    params.set('minCondition', String(minCondition));
  }
  return `https://www.cardmarket.com/fr/Pokemon/Products?${params.toString()}`;
}
