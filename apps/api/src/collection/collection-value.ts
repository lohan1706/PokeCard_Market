import { applyConditionPrice } from '../catalog/condition-price';

export type PricePoint = {
  date: string;
  amount: string;
};

export function money(value: number): string {
  return (Math.round(value * 100) / 100).toFixed(2);
}

export function cardUnitPrice(reference: string | null, coefficient: string | null): string | null {
  if (!reference || !coefficient) {
    return null;
  }
  return applyConditionPrice(reference, coefficient);
}

export function lineTotal(unit: string | null, quantity: number): string | null {
  if (!unit) {
    return null;
  }
  return money(Number(unit) * quantity);
}

export function changeAmount(current: string, previous: string): string {
  return money(Number(current) - Number(previous));
}

export function changePercent(current: string, previous: string): string | null {
  const before = Number(previous);
  if (!Number.isFinite(before) || before === 0) {
    return null;
  }
  return money(((Number(current) - before) / before) * 100);
}

export function previousPoint(points: PricePoint[], currentDate: string | null): PricePoint | null {
  const earlier = points
    .filter((point) => !currentDate || point.date < currentDate)
    .sort((left, right) => left.date.localeCompare(right.date));
  return earlier.at(-1) ?? null;
}

export function priceOn(points: PricePoint[], date: string): string | null {
  const known = points
    .filter((point) => point.date <= date)
    .sort((left, right) => left.date.localeCompare(right.date));
  return known.at(-1)?.amount ?? null;
}
