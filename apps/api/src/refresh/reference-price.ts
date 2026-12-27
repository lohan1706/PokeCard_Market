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

function trendLooksBroken(trend: string, avg: string | null, low: string | null): boolean {
  const value = Number(trend);
  if (value >= 0.1) {
    return false;
  }
  if (low && Number(low) >= 1 && value < Number(low) * 0.5) {
    return true;
  }
  if (avg && Number(avg) >= 1 && value < Number(avg) * 0.5) {
    return true;
  }
  return false;
}

export function referencePrice(row: GuideRow | undefined): GuidePrice | null {
  if (!row) {
    return null;
  }
  const trend = money(row.trend);
  const avg = money(row.avg);
  const low = money(row.low);
  if (trend && !trendLooksBroken(trend, avg, low)) {
    return { market: trend, low, mid: avg, basis: 'TREND' };
  }
  if (avg && !(low && Number(avg) < Number(low) * 0.5)) {
    return { market: avg, low, mid: avg, basis: 'AVG' };
  }
  if (low) {
    return { market: low, low, mid: avg, basis: 'LOW' };
  }
  return null;
}

export function sealedReferencePrice(row: GuideRow | undefined): GuidePrice | null {
  const price = referencePrice(row);
  if (!price || Number(price.market) < 0.1) {
    return null;
  }
  return price;
}

export function visibleSealedMarket(market: string | null | undefined): string | null {
  if (!market || Number(market) < 0.1) {
    return null;
  }
  return market;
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
