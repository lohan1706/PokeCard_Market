export type DealRow = {
  id: string;
  name: string;
  detail: string;
  href: string;
  sourceUrl: string | null;
  previous: string;
  current: string;
  changePercent: string;
  kind: 'card' | 'sealed';
};

export type DealsPage = {
  ready: boolean;
  cards: { comparedOn: string | null; previousOn: string | null; falls: DealRow[] };
  sealed: { comparedOn: string | null; previousOn: string | null; falls: DealRow[] };
  items: DealRow[];
};

export async function loadDeals(): Promise<DealsPage | null> {
  const base = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';
  const response = await fetch(`${base}/api/v1/deals`, { cache: 'no-store' });
  if (!response.ok) {
    return null;
  }
  return (await response.json()) as DealsPage;
}
