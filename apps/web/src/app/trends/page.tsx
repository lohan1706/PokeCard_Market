import { TrendsBrowser } from '@/components/trends-browser';

type TrendRow = {
  id: string;
  name: string;
  detail: string;
  href: string;
  sourceUrl: string | null;
  previous: string;
  current: string;
  changePercent: string;
};

type TrendGroup = {
  comparedOn: string | null;
  previousOn: string | null;
  rises: TrendRow[];
  falls: TrendRow[];
};

type TrendsPage = {
  cards: TrendGroup;
  sealed: TrendGroup;
};

async function loadTrends(): Promise<TrendsPage | null> {
  const base = process.env.API_INTERNAL_URL ?? 'http://localhost:3001';
  const response = await fetch(`${base}/api/v1/trends`, { cache: 'no-store' });
  if (!response.ok) {
    return null;
  }
  return (await response.json()) as TrendsPage;
}

export const dynamic = 'force-dynamic';

export default async function TrendsRoute() {
  const trends = await loadTrends();
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Marché</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Tendances</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Plus fortes hausses et baisses du prix de référence Cardmarket entre les deux derniers
        relevés. Ce prix mélange toutes les langues et tous les états.
      </p>
      {!trends ? (
        <p role="alert" className="mt-8 text-rose-800">
          Les tendances sont indisponibles.
        </p>
      ) : (
        <TrendsBrowser cards={trends.cards} sealed={trends.sealed} />
      )}
    </main>
  );
}
