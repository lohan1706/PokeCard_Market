import { cardmarketProductUrl } from './cardmarket-url';
import { applyConditionPrice, type ConditionQuote } from './condition-price';

export type Money = {
  amount: string;
  currency: string;
};

export type ConditionPrice = {
  code: string;
  label: string;
  amount: string;
};

export type CatalogVariant = {
  code: string;
  name: string;
  market: string | null;
  low: string | null;
  mid: string | null;
  high: string | null;
  currency: string | null;
  capturedOn: string | null;
  source: string | null;
  sourceUrl: string | null;
  priceBasis: string | null;
  conditions: ConditionPrice[];
};

export type CatalogCard = {
  id: string;
  name: string;
  number: string;
  rarity: string | null;
  supertype: string | null;
  subtypes: string[];
  hp: number | null;
  imageUrl: string | null;
  market: Money | null;
  set: {
    code: string;
    name: string;
    language: string;
    series: string | null;
    releaseDate: string | null;
  };
  variants: CatalogVariant[];
  conditions: ConditionQuote[];
  languages: Array<{ language: string; id: string; market: Money | null }>;
};

type Amount = { toString(): string };

export type CatalogPriceRow = {
  market: Amount;
  low: Amount | null;
  mid: Amount | null;
  high: Amount | null;
  currency: string;
  capturedOn: Date;
  priceBasis?: string | null;
  provider: { code: string; name: string };
};

export type CatalogCardRow = {
  id: string;
  name: string;
  number: string;
  rarity: string | null;
  supertype: string | null;
  subtypes: string[];
  hp: number | null;
  imageUrl: string | null;
  set: {
    code: string;
    name: string;
    language: string;
    series: string | null;
    releaseDate: Date | null;
  };
  variants: Array<{
    cardmarketProductId: number | null;
    variant: { code: string; name: string };
    prices: CatalogPriceRow[];
  }>;
};

export function formatAmount(value: Amount | null | undefined): string | null {
  if (!value) {
    return null;
  }
  const parsed = Number(value.toString());
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return parsed.toFixed(2);
}

export function formatDay(value: Date | null): string | null {
  if (!value) {
    return null;
  }
  return value.toISOString().slice(0, 10);
}

function preferredPrice(prices: CatalogPriceRow[]): CatalogPriceRow | undefined {
  const eur = prices.filter((price) => price.currency.trim() === 'EUR');
  const pool = eur.length > 0 ? eur : prices;
  return pool[0];
}

function conditionPrices(amount: string | null, conditions: ConditionQuote[]): ConditionPrice[] {
  if (!amount) {
    return [];
  }
  return conditions.map((condition) => ({
    code: condition.code,
    label: condition.label,
    amount: applyConditionPrice(amount, condition.coefficient),
  }));
}

export function presentCard(
  card: CatalogCardRow,
  conditions: ConditionQuote[] = [],
  selectedCondition?: string,
): CatalogCard {
  const selected = conditions.find((condition) => condition.code === selectedCondition);
  const variants = card.variants.map((printing) => {
    const price = preferredPrice(printing.prices);
    const reference = formatAmount(price?.market);
    const market =
      reference && selected ? applyConditionPrice(reference, selected.coefficient) : reference;
    return {
      code: printing.variant.code,
      name: printing.variant.name,
      market,
      low: formatAmount(price?.low),
      mid: formatAmount(price?.mid),
      high: formatAmount(price?.high),
      currency: price?.currency.trim() ?? null,
      capturedOn: formatDay(price?.capturedOn ?? null),
      source: price?.provider.name ?? null,
      sourceUrl: cardmarketProductUrl(printing.cardmarketProductId, {
        language: card.set.language,
      }),
      priceBasis: price?.priceBasis ?? null,
      conditions: conditionPrices(reference, conditions),
    };
  });

  const priced = variants
    .filter((variant) => variant.market !== null && variant.currency)
    .sort((left, right) => Number(left.market) - Number(right.market));
  const eur = priced.filter((variant) => variant.currency === 'EUR');
  const lowest = (eur.length > 0 ? eur : priced)[0];

  return {
    id: card.id,
    name: card.name,
    number: card.number,
    rarity: card.rarity,
    supertype: card.supertype,
    subtypes: card.subtypes,
    hp: card.hp,
    imageUrl: card.imageUrl,
    market:
      lowest?.market && lowest.currency
        ? { amount: lowest.market, currency: lowest.currency }
        : null,
    set: {
      code: card.set.code,
      name: card.set.name,
      language: card.set.language,
      series: card.set.series,
      releaseDate: formatDay(card.set.releaseDate),
    },
    variants,
    conditions,
    languages: [],
  };
}
