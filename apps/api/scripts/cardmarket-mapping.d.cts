export function parseProductName(name: string): { base: string; detail: string | null };

export function cardMatchInfo(source: string): {
  englishName: string | null;
  detail: string | null;
  holo: boolean;
};

export function correctCardmarketMappings(
  cards: Array<{
    setCode: string;
    number: string;
    englishName: string | null;
    detail: string | null;
    holo: boolean;
    variants: Array<{ code: string; cardmarket: number | null }>;
  }>,
  sets: Array<{ code: string; cardmarketExpansionId: number | null }>,
  products: Array<{ idProduct: number; name: string; idExpansion: number }>,
): number;
