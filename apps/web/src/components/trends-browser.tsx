'use client';

import Link from 'next/link';
import { MarketSearch, matchesMarketQuery } from '@/components/market-search';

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

export function TrendsBrowser({ cards, sealed }: { cards: TrendGroup; sealed: TrendGroup }) {
  return (
    <MarketSearch label="Rechercher une carte ou un produit">
      {(query) => (
        <div className="mt-8 grid gap-10">
          <TrendSection title="Cartes" group={cards} query={query} />
          <TrendSection title="Produits scellés" group={sealed} query={query} />
        </div>
      )}
    </MarketSearch>
  );
}

function TrendSection({
  title,
  group,
  query,
}: {
  title: string;
  group: TrendGroup;
  query: string;
}) {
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
        <TrendList
          title="Hausses"
          rows={group.rises.filter((row) => matchesMarketQuery(query, row))}
        />
        <TrendList
          title="Baisses"
          rows={group.falls.filter((row) => matchesMarketQuery(query, row))}
        />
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
                {row.detail} · prix de référence {row.previous} € → {row.current} € ·{' '}
                {row.changePercent} % · toutes langues, tous états
              </p>
              {row.sourceUrl ? (
                <a
                  href={row.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-sky-800 hover:underline"
                >
                  Voir les offres sur Cardmarket
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
