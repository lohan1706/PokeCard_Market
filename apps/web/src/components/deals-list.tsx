import Link from 'next/link';
import type { DealRow, DealsPage } from '@/lib/deals';

export function DealsList({
  deals,
  items,
  limit,
}: {
  deals: DealsPage;
  items?: DealRow[];
  limit?: number;
}) {
  const rows = items ?? deals.items;
  const visible = limit ? rows.slice(0, limit) : rows;
  if (!deals.ready) {
    return (
      <p className="mt-3 text-sm text-slate-600">
        Il faut deux relevés de prix pour repérer les baisses.
      </p>
    );
  }
  if (visible.length === 0) {
    return <p className="mt-3 text-sm text-slate-600">Aucune baisse sur cette période.</p>;
  }
  return (
    <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
      {visible.map((item) => (
        <DealItem key={`${item.kind}-${item.id}-${item.detail}`} item={item} />
      ))}
    </ul>
  );
}

function DealItem({ item }: { item: DealRow }) {
  return (
    <li className="px-4 py-3">
      <Link href={item.href} className="font-medium text-sky-800 hover:underline">
        {item.name}
      </Link>
      <p className="text-sm text-slate-600">
        {item.kind === 'card' ? 'Carte' : 'Produit scellé'} · {item.detail} · prix de référence{' '}
        {item.previous} € → {item.current} € · {item.changePercent} % · toutes langues, tous états
      </p>
      {item.sourceUrl ? (
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="text-sm font-medium text-sky-800 hover:underline"
        >
          Voir les offres sur Cardmarket
        </a>
      ) : null}
    </li>
  );
}
