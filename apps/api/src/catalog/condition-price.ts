export type ConditionQuote = {
  code: string;
  label: string;
  coefficient: string;
};

export function applyConditionPrice(amount: string, coefficient: string): string {
  const price = Number(amount);
  const factor = Number(coefficient);
  if (!Number.isFinite(price) || !Number.isFinite(factor) || price < 0 || factor <= 0) {
    throw new Error('Prix ou coefficient d’état invalide');
  }
  return (Math.round(price * factor * 100) / 100).toFixed(2);
}

export const CARDMARKET_CONDITIONS = [
  { code: 'MT', label: 'Mint', coefficient: '1.1500', sortOrder: 1 },
  { code: 'NM', label: 'Near Mint', coefficient: '1.0000', sortOrder: 2 },
  { code: 'EX', label: 'Excellent', coefficient: '0.8500', sortOrder: 3 },
  { code: 'GD', label: 'Good', coefficient: '0.7000', sortOrder: 4 },
  { code: 'LP', label: 'Light Played', coefficient: '0.5000', sortOrder: 5 },
  { code: 'PL', label: 'Played', coefficient: '0.3500', sortOrder: 6 },
  { code: 'PO', label: 'Poor', coefficient: '0.2000', sortOrder: 7 },
] as const;
