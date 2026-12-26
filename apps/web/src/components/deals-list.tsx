import Link from 'next/link';
import type { DealRow, DealsPage } from '@/lib/deals';

export function DealsList({ deals, limit }: { deals: DealsPage; limit?: number }) {
  const items = limit ? deals.items.slice(0, limit) : deals.items;
  if (!deals.ready) {
    return (
      <p className="mt-3 text-sm text-slate-600">
        Il faut deux relevés de prix pour repérer les baisses.
      </p>
    );
  }
  if (items.length === 0) {
    return <p className="mt-3 text-sm text-slate-600">Aucune baisse sur cette période.</p>;
  }
  return (
    <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
      {items.map((item) => (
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
        {item.kind === 'card' ? 'Carte' : 'Produit scellé'} · {item.detail} · {item.previous} € →{' '}
        {item.current} € · {item.changePercent} %
      </p>
    </li>
  );
}
