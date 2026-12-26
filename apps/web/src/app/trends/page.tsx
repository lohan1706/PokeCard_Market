import Link from 'next/link';

type TrendRow = {
  id: string;
  name: string;
  detail: string;
  href: string;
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
        relevés.
      </p>
      {!trends ? (
        <p role="alert" className="mt-8 text-rose-800">
          Les tendances sont indisponibles.
        </p>
      ) : (
        <div className="mt-8 grid gap-10">
          <TrendSection title="Cartes" group={trends.cards} />
          <TrendSection title="Produits scellés" group={trends.sealed} />
        </div>
      )}
    </main>
  );
}

function TrendSection({ title, group }: { title: string; group: TrendGroup }) {
  return (
    <section>
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      {group.comparedOn && group.previousOn ? (
        <p className="mt-2 text-sm text-slate-600">
          Comparaison du {group.previousOn} au {group.comparedOn}.
        </p>
      ) : (
        <p className="mt-2 text-sm text-slate-600">
          Il faut deux relevés de prix pour calculer une tendance.
        </p>
      )}
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <TrendList title="Hausses" rows={group.rises} />
        <TrendList title="Baisses" rows={group.falls} />
      </div>
    </section>
  );
}

function TrendList({ title, rows }: { title: string; rows: TrendRow[] }) {
  return (
    <div>
      <h3 className="text-lg font-semibold tracking-tight">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">Aucun mouvement sur cette période.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200">
          {rows.map((row) => (
            <li key={`${row.id}-${row.detail}`} className="px-4 py-3">
              <Link href={row.href} className="font-medium text-sky-800 hover:underline">
                {row.name}
              </Link>
              <p className="text-sm text-slate-600">
                {row.detail} · {row.previous} € → {row.current} € · {row.changePercent} %
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
