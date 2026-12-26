import Link from 'next/link';
import { DealsList } from '@/components/deals-list';
import { buildApiUrl } from '@/lib/api';
import { loadDeals } from '@/lib/deals';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const deals = await loadDeals();
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-6 py-16">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">PokéCard Market</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">PokéCard Market</h1>
      <p className="mt-4 text-lg text-slate-600">
        Recherchez, suivez et estimez une collection de cartes. L’inscription et la connexion
        ouvrent le tableau de bord.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          href="/login"
          className="rounded-md bg-sky-700 px-4 py-2 font-medium text-white hover:bg-sky-800"
        >
          Connexion
        </Link>
        <Link
          href="/register"
          className="rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-100"
        >
          Inscription
        </Link>
        <Link
          href="/cards"
          className="rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-100"
        >
          Catalogue
        </Link>
        <Link
          href="/sealed"
          className="rounded-md border border-slate-300 px-4 py-2 font-medium text-slate-700 hover:bg-slate-100"
        >
          Produits scellés
        </Link>
      </div>
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-2xl font-semibold tracking-tight">Meilleures affaires</h2>
          <Link href="/deals" className="text-sm font-medium text-sky-800 hover:underline">
            Voir toutes les baisses
          </Link>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Les cartes et produits scellés dont le prix de référence Cardmarket a le plus baissé,
          toutes langues et tous états, même hors collection.
        </p>
        {!deals ? (
          <p role="alert" className="mt-4 text-rose-800">
            Les meilleures affaires sont indisponibles.
          </p>
        ) : (
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="text-lg font-semibold tracking-tight">Cartes</h3>
              <DealsList deals={deals} items={deals.cards.falls} limit={3} />
            </div>
            <div>
              <h3 className="text-lg font-semibold tracking-tight">Produits scellés</h3>
              <DealsList deals={deals} items={deals.sealed.falls} limit={3} />
            </div>
          </div>
        )}
      </section>
      <p className="mt-6 text-sm text-slate-500">
        Santé de l’API : <code className="text-slate-800">{buildApiUrl('/health')}</code>
      </p>
    </main>
  );
}
