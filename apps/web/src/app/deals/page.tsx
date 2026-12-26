import { DealsList } from '@/components/deals-list';
import { loadDeals } from '@/lib/deals';

export const dynamic = 'force-dynamic';

export default async function DealsRoute() {
  const deals = await loadDeals();
  return (
    <main className="mx-auto min-h-screen max-w-5xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Marché</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Meilleures affaires</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Cartes et produits scellés dont le prix de référence Cardmarket a le plus baissé entre les
        deux derniers relevés. La liste ne dépend pas de votre collection.
      </p>
      {!deals ? (
        <p role="alert" className="mt-8 text-rose-800">
          Les meilleures affaires sont indisponibles.
        </p>
      ) : (
        <div className="mt-8">
          <DealsPeriod deals={deals} />
          <section className="mt-8">
            <h2 className="text-2xl font-semibold tracking-tight">Cartes</h2>
            <DealsList deals={deals} items={deals.cards.falls} />
          </section>
          <section className="mt-8">
            <h2 className="text-2xl font-semibold tracking-tight">Produits scellés</h2>
            <DealsList deals={deals} items={deals.sealed.falls} />
          </section>
        </div>
      )}
    </main>
  );
}

function DealsPeriod({ deals }: { deals: NonNullable<Awaited<ReturnType<typeof loadDeals>>> }) {
  const periods = [
    deals.cards.comparedOn && deals.cards.previousOn
      ? `Cartes : du ${deals.cards.previousOn} au ${deals.cards.comparedOn}.`
      : null,
    deals.sealed.comparedOn && deals.sealed.previousOn
      ? `Produits scellés : du ${deals.sealed.previousOn} au ${deals.sealed.comparedOn}.`
      : null,
  ].filter(Boolean);
  if (periods.length === 0) {
    return null;
  }
  return <p className="text-sm text-slate-600">{periods.join(' ')}</p>;
}
