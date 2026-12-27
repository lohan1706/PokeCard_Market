import Link from 'next/link';
import { CatalogBrowser } from '@/components/catalog-browser';
import { catalogQueryFromParams } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = catalogQueryFromParams(await searchParams);
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-12">
      <p className="text-sm font-medium tracking-wide text-sky-700 uppercase">Catalogue</p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight">Cartes</h1>
      <p className="mt-3 max-w-2xl text-slate-600">
        Catalogue en français, anglais, italien, japonais et chinois. Le prix de référence
        Cardmarket mélange toutes les langues et tous les états. Le lien Cardmarket ouvre les offres
        de la langue de la carte. Un état choisi affiche seulement une estimation, pas un prix
        Cardmarket. Les images restent hébergées par TCGdex.{' '}
        <Link href="/sealed" className="font-medium text-sky-800 hover:underline">
          Voir les blisters, ETB et coffrets
        </Link>
      </p>
      <CatalogBrowser query={query} />
    </main>
  );
}
