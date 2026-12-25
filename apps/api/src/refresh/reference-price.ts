export type GuidePrice = {
  market: string;
  low: string | null;
  mid: string | null;
  basis: 'TREND' | 'AVG' | 'LOW';
};

type GuideRow = {
  trend?: number | null;
  avg?: number | null;
  low?: number | null;
};

function money(value: number | null | undefined): string | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return value.toFixed(2);
}

export function referencePrice(row: GuideRow | undefined): GuidePrice | null {
  if (!row) {
    return null;
  }
  const trend = money(row.trend);
  if (trend) {
    return { market: trend, low: money(row.low), mid: money(row.avg), basis: 'TREND' };
  }
  const avg = money(row.avg);
  if (avg) {
    return { market: avg, low: money(row.low), mid: avg, basis: 'AVG' };
  }
  const low = money(row.low);
  if (low) {
    return { market: low, low, mid: null, basis: 'LOW' };
  }
  return null;
}

export function guideDay(createdAt: string, now = new Date()): Date {
  const day = createdAt.slice(0, 10);
  const today = now.toISOString().slice(0, 10);
  return new Date(`${day <= today ? day : today}T00:00:00.000Z`);
}

export function refreshDue(lastSuccess: Date | null, now: Date, maxAgeMs: number): boolean {
  if (!lastSuccess) {
    return true;
  }
  return now.getTime() - lastSuccess.getTime() >= maxAgeMs;
}

export const PRICE_REFRESH_MS = 20 * 60 * 60 * 1000;
export const CATALOG_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
